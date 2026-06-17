"""
Bright Data 海外社媒网红营销情报平台 — FastAPI 后端
"""
import csv
import io
import json
import logging
import threading
from datetime import datetime
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Depends, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import or_, func

from backend.database import get_db, init_db
from backend.models import Setting, Task, Influencer, Post, Competitor, CompetitorCampaign, Alert
from backend.brightdata import BrightDataClient, normalize_data
from backend.kol_scorer import calculate_kol_score
from backend.scheduler import start_scheduler, stop_scheduler, add_recurring_task, remove_task

# 前端构建产物目录
FRONTEND_DIST = Path(__file__).parent.parent / "frontend" / "dist"

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Bright Data Influencer Intelligence", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Pydantic schemas ────────────────────────────────────────────────

class SettingUpdate(BaseModel):
    key: str
    value: str

class TaskCreate(BaseModel):
    name: str
    platform: str
    urls: list[str]
    is_recurring: bool = False
    interval_minutes: int = 60

class TaskUpdate(BaseModel):
    name: Optional[str] = None
    status: Optional[str] = None
    is_recurring: Optional[bool] = None
    interval_minutes: Optional[int] = None

class CompetitorCreate(BaseModel):
    name: str
    platform: str
    profile_url: Optional[str] = None
    tracked_influencers: Optional[list[str]] = None
    notes: Optional[str] = None

class BulkUrls(BaseModel):
    urls: list[str]
    platform: str


# ─── Helpers ─────────────────────────────────────────────────────────

def get_api_key(db: Session) -> str:
    setting = db.query(Setting).filter(Setting.key == "brightdata_api_key").first()
    if not setting:
        raise HTTPException(400, "Bright Data API Key 未配置，请先在设置页面配置")
    return setting.value


def create_alert(db: Session, level: str, title: str, message: str, source: str = "system"):
    alert = Alert(level=level, title=title, message=message, source=source)
    db.add(alert)
    db.commit()


def run_task(task_id: int):
    """Background thread: run a scrape task."""
    from backend.database import SessionLocal
    db = SessionLocal()
    try:
        task = db.query(Task).filter(Task.id == task_id).first()
        if not task:
            return
        task.status = "running"
        db.commit()

        api_key = get_api_key(db)
        client = BrightDataClient(api_key)

        all_results = []
        urls = task.urls or []
        total = len(urls)
        task.total_urls = total
        db.commit()

        # Process in batches of 10
        batch_size = 50
        for i in range(0, total, batch_size):
            batch = urls[i : i + batch_size]
            result = client.scrape_and_wait(batch, task.platform, max_wait=120)

            if result["status"] == "error":
                create_alert(db, "error", f"任务 {task.name} 采集失败", result.get("error", ""), "task")
                task.status = "failed"
                task.error_message = result.get("error", "")
                db.commit()
                return

            for item in result.get("data", []):
                normalized = normalize_data(item, task.platform)
                _upsert_influencer(db, normalized, task.id)
                all_results.append(normalized)

            task.completed_urls = min(i + batch_size, total)
            task.progress = int((task.completed_urls / total) * 100) if total > 0 else 100
            db.commit()

        task.status = "completed"
        task.progress = 100
        db.commit()
        create_alert(db, "success", f"任务 {task.name} 完成", f"成功采集 {len(all_results)} 条数据", "task")

    except Exception as e:
        logger.exception(f"Task {task_id} failed")
        task = db.query(Task).filter(Task.id == task_id).first()
        if task:
            task.status = "failed"
            task.error_message = str(e)
            db.commit()
        create_alert(db, "error", f"任务异常", str(e), "task")
    finally:
        db.close()


def _normalize_url(url: str) -> str:
    """标准化 URL：去除尾部斜杠、统一小写用户名部分"""
    if not url:
        return ""
    url = url.rstrip("/").lower()
    # Instagram: https://www.instagram.com/username
    # TikTok: https://www.tiktok.com/@username
    return url


def _upsert_influencer(db: Session, data: dict, task_id: int):
    url = _normalize_url(data.get("url", ""))
    if not url:
        return
    data["url"] = url
    existing = db.query(Influencer).filter(Influencer.url == url).first()
    if existing:
        for k, v in data.items():
            if k != "raw_data" and v:
                setattr(existing, k, v)
        existing.task_id = task_id
    else:
        inf = Influencer(**data, task_id=task_id)
        db.add(inf)
    db.commit()

    # Calculate KOL score
    inf = db.query(Influencer).filter(Influencer.url == url).first()
    if inf:
        all_inf = [
            {
                "followers": i.followers,
                "engagement_rate": i.engagement_rate,
                "avg_likes": i.avg_likes,
                "avg_comments": i.avg_comments,
                "avg_shares": i.avg_shares,
                "posts_count": i.posts_count,
                "is_verified": i.is_verified,
                "category": i.category or "",
            }
            for i in db.query(Influencer).all()
        ]
        score = calculate_kol_score(
            {
                "followers": inf.followers,
                "engagement_rate": inf.engagement_rate,
                "avg_likes": inf.avg_likes,
                "avg_comments": inf.avg_comments,
                "avg_shares": inf.avg_shares,
                "posts_count": inf.posts_count,
                "is_verified": inf.is_verified,
                "category": inf.category or "",
            },
            all_inf,
        )
        for k, v in score.items():
            setattr(inf, k, v)
        db.commit()


# ─── Lifecycle ────────────────────────────────────────────────────────

@app.on_event("startup")
def on_startup():
    init_db()
    start_scheduler()
    # Re-schedule recurring tasks
    from backend.database import SessionLocal
    db = SessionLocal()
    try:
        tasks = db.query(Task).filter(Task.is_recurring == True, Task.status != "failed").all()
        for t in tasks:
            add_recurring_task(t.id, t.interval_minutes, run_task)
    finally:
        db.close()


@app.on_event("shutdown")
def on_shutdown():
    stop_scheduler()


# ─── Settings ─────────────────────────────────────────────────────────

@app.get("/api/settings")
def get_settings(db: Session = Depends(get_db)):
    settings = db.query(Setting).all()
    return {s.key: s.value for s in settings}


@app.put("/api/settings")
def update_setting(body: SettingUpdate, db: Session = Depends(get_db)):
    existing = db.query(Setting).filter(Setting.key == body.key).first()
    if existing:
        existing.value = body.value
    else:
        db.add(Setting(key=body.key, value=body.value))
    db.commit()
    return {"ok": True}


@app.post("/api/settings/validate-key")
def validate_api_key(db: Session = Depends(get_db)):
    api_key = get_api_key(db)
    client = BrightDataClient(api_key)
    valid = client.validate_key()
    return {"valid": valid}


# ─── Tasks ────────────────────────────────────────────────────────────

@app.get("/api/tasks")
def list_tasks(
    status: Optional[str] = None,
    platform: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(Task)
    if status:
        q = q.filter(Task.status == status)
    if platform:
        q = q.filter(Task.platform == platform)
    return q.order_by(Task.created_at.desc()).all()


@app.post("/api/tasks")
def create_task(body: TaskCreate, db: Session = Depends(get_db)):
    # Validate API key exists
    get_api_key(db)

    task = Task(
        name=body.name,
        platform=body.platform,
        urls=body.urls,
        is_recurring=body.is_recurring,
        interval_minutes=body.interval_minutes,
        total_urls=len(body.urls),
    )
    db.add(task)
    db.commit()
    db.refresh(task)

    # Start background thread
    thread = threading.Thread(target=run_task, args=(task.id,), daemon=True)
    thread.start()

    if body.is_recurring:
        add_recurring_task(task.id, body.interval_minutes, run_task)

    create_alert(db, "info", f"任务已创建: {task.name}", f"共 {len(body.urls)} 个链接", "task")
    return task


@app.put("/api/tasks/{task_id}")
def update_task(task_id: int, body: TaskUpdate, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(404, "Task not found")
    if body.name is not None:
        task.name = body.name
    if body.status is not None:
        task.status = body.status
    if body.is_recurring is not None:
        task.is_recurring = body.is_recurring
        if body.is_recurring:
            add_recurring_task(task.id, task.interval_minutes, run_task)
        else:
            remove_task(task.id)
    if body.interval_minutes is not None:
        task.interval_minutes = body.interval_minutes
        if task.is_recurring:
            add_recurring_task(task.id, body.interval_minutes, run_task)
    db.commit()
    return task


@app.post("/api/tasks/{task_id}/rerun")
def rerun_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(404, "Task not found")
    task.status = "pending"
    task.progress = 0
    task.completed_urls = 0
    task.error_message = None
    db.commit()
    thread = threading.Thread(target=run_task, args=(task.id,), daemon=True)
    thread.start()
    return task


@app.delete("/api/tasks/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(404, "Task not found")
    remove_task(task_id)
    db.delete(task)
    db.commit()
    return {"ok": True}


# ─── Influencers ──────────────────────────────────────────────────────

@app.get("/api/influencers")
def list_influencers(
    platform: Optional[str] = None,
    min_score: Optional[float] = None,
    max_score: Optional[float] = None,
    level: Optional[str] = None,
    min_followers: Optional[int] = None,
    max_followers: Optional[int] = None,
    country: Optional[str] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
    sort_by: str = "kol_score",
    sort_order: str = "desc",
    page: int = 1,
    page_size: int = 20,
    db: Session = Depends(get_db),
):
    q = db.query(Influencer)
    if platform:
        q = q.filter(Influencer.platform == platform)
    if min_score is not None:
        q = q.filter(Influencer.kol_score >= min_score)
    if max_score is not None:
        q = q.filter(Influencer.kol_score <= max_score)
    if level:
        q = q.filter(Influencer.kol_level == level)
    if min_followers is not None:
        q = q.filter(Influencer.followers >= min_followers)
    if max_followers is not None:
        q = q.filter(Influencer.followers <= max_followers)
    if country:
        q = q.filter(Influencer.country.contains(country))
    if category:
        q = q.filter(Influencer.category.contains(category))
    if search:
        q = q.filter(
            or_(
                Influencer.username.contains(search),
                Influencer.display_name.contains(search),
            )
        )

    # Sorting
    sort_col = getattr(Influencer, sort_by, Influencer.kol_score)
    if sort_order == "desc":
        q = q.order_by(sort_col.desc())
    else:
        q = q.order_by(sort_col.asc())

    total = q.count()
    items = q.offset((page - 1) * page_size).limit(page_size).all()
    return {"total": total, "page": page, "page_size": page_size, "items": items}


@app.get("/api/influencers/{influencer_id}")
def get_influencer(influencer_id: int, db: Session = Depends(get_db)):
    inf = db.query(Influencer).filter(Influencer.id == influencer_id).first()
    if not inf:
        raise HTTPException(404, "Influencer not found")
    return inf


@app.post("/api/influencers/{influencer_id}/rescore")
def rescore_influencer(influencer_id: int, db: Session = Depends(get_db)):
    inf = db.query(Influencer).filter(Influencer.id == influencer_id).first()
    if not inf:
        raise HTTPException(404, "Influencer not found")
    all_inf = [
        {
            "followers": i.followers, "engagement_rate": i.engagement_rate,
            "avg_likes": i.avg_likes, "avg_comments": i.avg_comments,
            "avg_shares": i.avg_shares, "posts_count": i.posts_count,
            "is_verified": i.is_verified, "category": i.category or "",
        }
        for i in db.query(Influencer).all()
    ]
    score = calculate_kol_score(
        {
            "followers": inf.followers, "engagement_rate": inf.engagement_rate,
            "avg_likes": inf.avg_likes, "avg_comments": inf.avg_comments,
            "avg_shares": inf.avg_shares, "posts_count": inf.posts_count,
            "is_verified": inf.is_verified, "category": inf.category or "",
        },
        all_inf,
    )
    for k, v in score.items():
        setattr(inf, k, v)
    db.commit()
    return inf


# ─── Dashboard Stats ──────────────────────────────────────────────────

@app.get("/api/dashboard")
def dashboard_stats(db: Session = Depends(get_db)):
    total_influencers = db.query(Influencer).count()
    ig_count = db.query(Influencer).filter(Influencer.platform == "instagram").count()
    tt_count = db.query(Influencer).filter(Influencer.platform == "tiktok").count()
    total_tasks = db.query(Task).count()
    running_tasks = db.query(Task).filter(Task.status == "running").count()
    completed_tasks = db.query(Task).filter(Task.status == "completed").count()
    failed_tasks = db.query(Task).filter(Task.status == "failed").count()

    avg_score = db.query(func.avg(Influencer.kol_score)).scalar() or 0
    total_followers = db.query(func.sum(Influencer.followers)).scalar() or 0
    avg_engagement = db.query(func.avg(Influencer.engagement_rate)).scalar() or 0

    # Level distribution
    level_dist = {}
    for lvl in ["S", "A", "B", "C", "D"]:
        level_dist[lvl] = db.query(Influencer).filter(Influencer.kol_level == lvl).count()

    # Top KOLs
    top_kols = db.query(Influencer).order_by(Influencer.kol_score.desc()).limit(10).all()

    # Platform distribution
    platform_dist = {"instagram": ig_count, "tiktok": tt_count}

    # Recent alerts
    recent_alerts = db.query(Alert).order_by(Alert.created_at.desc()).limit(10).all()
    unread_alerts = db.query(Alert).filter(Alert.is_read == False).count()

    return {
        "total_influencers": total_influencers,
        "ig_count": ig_count,
        "tt_count": tt_count,
        "total_tasks": total_tasks,
        "running_tasks": running_tasks,
        "completed_tasks": completed_tasks,
        "failed_tasks": failed_tasks,
        "avg_score": round(float(avg_score), 1),
        "total_followers": int(total_followers),
        "avg_engagement": round(float(avg_engagement), 2),
        "level_distribution": level_dist,
        "top_kols": top_kols,
        "platform_distribution": platform_dist,
        "recent_alerts": recent_alerts,
        "unread_alerts": unread_alerts,
    }


# ─── Competitors ──────────────────────────────────────────────────────

@app.get("/api/competitors")
def list_competitors(db: Session = Depends(get_db)):
    return db.query(Competitor).order_by(Competitor.created_at.desc()).all()


@app.post("/api/competitors")
def create_competitor(body: CompetitorCreate, db: Session = Depends(get_db)):
    comp = Competitor(**body.model_dump())
    db.add(comp)
    db.commit()
    db.refresh(comp)
    return comp


@app.delete("/api/competitors/{comp_id}")
def delete_competitor(comp_id: int, db: Session = Depends(get_db)):
    comp = db.query(Competitor).filter(Competitor.id == comp_id).first()
    if not comp:
        raise HTTPException(404, "Competitor not found")
    db.delete(comp)
    db.commit()
    return {"ok": True}


@app.get("/api/competitors/{comp_id}/campaigns")
def list_campaigns(comp_id: int, db: Session = Depends(get_db)):
    return (
        db.query(CompetitorCampaign)
        .filter(CompetitorCampaign.competitor_id == comp_id)
        .order_by(CompetitorCampaign.detected_at.desc())
        .all()
    )


# ─── Alerts ───────────────────────────────────────────────────────────

@app.get("/api/alerts")
def list_alerts(
    level: Optional[str] = None,
    is_read: Optional[bool] = None,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    q = db.query(Alert)
    if level:
        q = q.filter(Alert.level == level)
    if is_read is not None:
        q = q.filter(Alert.is_read == is_read)
    return q.order_by(Alert.created_at.desc()).limit(limit).all()


@app.put("/api/alerts/{alert_id}/read")
def mark_alert_read(alert_id: int, db: Session = Depends(get_db)):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(404, "Alert not found")
    alert.is_read = True
    db.commit()
    return {"ok": True}


@app.put("/api/alerts/read-all")
def mark_all_alerts_read(db: Session = Depends(get_db)):
    db.query(Alert).filter(Alert.is_read == False).update({"is_read": True})
    db.commit()
    return {"ok": True}


# ─── Export ────────────────────────────────────────────────────────────

@app.get("/api/export/influencers")
def export_influencers(
    format: str = "csv",
    platform: Optional[str] = None,
    level: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(Influencer)
    if platform:
        q = q.filter(Influencer.platform == platform)
    if level:
        q = q.filter(Influencer.kol_level == level)
    items = q.order_by(Influencer.kol_score.desc()).all()

    def _truncate(text, maxlen=60):
        if not text:
            return ""
        return text[:maxlen] + "..." if len(text) > maxlen else text

    if format == "json":
        data = [
            {
                "platform": i.platform, "username": i.username, "url": i.url,
                "display_name": i.display_name, "followers": i.followers,
                "following": i.following, "posts_count": i.posts_count,
                "avg_likes": round(i.avg_likes or 0, 1),
                "avg_comments": round(i.avg_comments or 0, 1),
                "engagement_rate": round(i.engagement_rate or 0, 2),
                "kol_score": i.kol_score, "kol_level": i.kol_level,
                "score_followers": i.score_followers, "score_engagement": i.score_engagement,
                "score_content": i.score_content, "score_growth": i.score_growth,
                "score_business": i.score_business,
                "kol_suggestion": _truncate(i.kol_suggestion, 80),
                "country": i.country or "", "category": i.category or "",
                "is_verified": i.is_verified,
            }
            for i in items
        ]
        content = json.dumps(data, ensure_ascii=False, indent=2, default=str)
        return StreamingResponse(
            io.BytesIO(content.encode("utf-8")),
            media_type="application/json",
            headers={"Content-Disposition": "attachment; filename=influencers.json"},
        )

    # CSV
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Platform", "Username", "URL", "Display Name", "Followers",
        "Following", "Posts", "Avg Likes", "Avg Comments",
        "Engagement Rate", "KOL Score", "KOL Level",
        "Score Followers", "Score Engagement", "Score Content", "Score Growth", "Score Business",
        "Suggestion", "Country", "Category", "Verified",
    ])
    for i in items:
        writer.writerow([
            i.platform, i.username, i.url, i.display_name, i.followers,
            i.following, i.posts_count, round(i.avg_likes or 0, 1), round(i.avg_comments or 0, 1),
            round(i.engagement_rate or 0, 2), i.kol_score, i.kol_level,
            i.score_followers, i.score_engagement, i.score_content, i.score_growth, i.score_business,
            _truncate(i.kol_suggestion, 60), i.country or "", i.category or "", i.is_verified,
        ])
    content = output.getvalue()
    return StreamingResponse(
        io.BytesIO(content.encode("utf-8-sig")),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=influencers.csv"},
    )


# ─── Health ───────────────────────────────────────────────────────────

@app.get("/api/health")
def health():
    return {"status": "ok", "time": datetime.utcnow().isoformat()}


# ─── Clear All Data ──────────────────────────────────────────────────

@app.delete("/api/clear-all")
def clear_all_data(db: Session = Depends(get_db)):
    """清空所有采集数据（保留 API Key 设置）"""
    from backend.scheduler import remove_task
    # Remove all scheduled tasks
    for t in db.query(Task).all():
        remove_task(t.id)
    # Clear tables
    db.query(CompetitorCampaign).delete()
    db.query(Competitor).delete()
    db.query(Post).delete()
    db.query(Influencer).delete()
    db.query(Task).delete()
    db.query(Alert).delete()
    db.commit()
    return {"ok": True, "message": "所有数据已清空"}


# ─── Serve Frontend ──────────────────────────────────────────────────

if FRONTEND_DIST.exists() and (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="static-assets")

    @app.get("/{full_path:path}")
    async def serve_spa(request: Request, full_path: str):
        """SPA catch-all: 返回 index.html 让前端路由接管"""
        file_path = FRONTEND_DIST / full_path
        if file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(FRONTEND_DIST / "index.html")
else:
    @app.get("/")
    async def frontend_not_built():
        """前端未构建时的提示页面"""
        return HTMLResponse(
            """<!DOCTYPE html><html><head><meta charset="utf-8"><title>Bright Data</title>
            <style>body{font-family:system-ui;display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0;background:#f8fafc;color:#334155;}
            .box{text-align:center;max-width:480px;padding:2rem;}.box h1{font-size:1.5rem;margin-bottom:1rem;}.box code{background:#e2e8f0;padding:0.4rem 0.8rem;border-radius:0.5rem;font-size:0.9rem;display:block;margin:0.5rem 0;}</style>
            </head><body><div class="box"><h1>Bright Data · 海外社媒网红营销情报平台</h1>
            <p>后端已启动，但前端尚未构建。请先执行：</p>
            <code>cd frontend && npm install && npm run build</code>
            <p>构建完成后刷新此页面即可。</p>
            </div></body></html>"""
        )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
