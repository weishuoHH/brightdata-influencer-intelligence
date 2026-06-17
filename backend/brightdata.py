import requests
import json
import time
import logging
from typing import Optional

logger = logging.getLogger(__name__)

INSTAGRAM_DATASET_ID = "gd_l1vikfch901nx3by4"
TIKTOK_DATASET_ID = "gd_l1villgoiiidt09ci"
BASE_URL = "https://api.brightdata.com/datasets/v3"


class BrightDataClient:
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }

    def scrape_profiles(self, urls: list[str], platform: str, max_retries: int = 5) -> dict:
        """Submit a scrape request for a batch of profile URLs with retry."""
        dataset_id = INSTAGRAM_DATASET_ID if platform == "instagram" else TIKTOK_DATASET_ID
        # Instagram 不需要 country 字段，TikTok 需要
        if platform == "instagram":
            input_data = [{"url": url} for url in urls]
        else:
            input_data = [{"url": url, "country": ""} for url in urls]

        payload = json.dumps({"input": input_data})

        last_error = None
        for attempt in range(max_retries):
            try:
                response = requests.post(
                    f"{BASE_URL}/scrape?dataset_id={dataset_id}&notify=false&include_errors=true",
                    headers=self.headers,
                    data=payload,
                    timeout=120,
                )
                # 202 = 异步处理中，需轮询
                if response.status_code == 202:
                    try:
                        body = response.json()
                        if "snapshot_id" in body:
                            return {"status": "pending", "snapshot_id": body["snapshot_id"], "data": []}
                    except Exception:
                        pass
                    return {"status": "error", "error": "HTTP 202: async pending", "data": []}

                if response.status_code != 200:
                    logger.error(f"Bright Data API error: {response.status_code} {response.text[:200]}")
                    return {"status": "error", "error": f"HTTP {response.status_code}: {response.text[:200]}", "data": []}

                # API 返回 NDJSON（每行一条 JSON），也可能返回标准 JSON
                raw_text = response.text.strip()
                data_list = []
                for line in raw_text.splitlines():
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        obj = json.loads(line)
                        if isinstance(obj, list):
                            data_list.extend(obj)
                        elif isinstance(obj, dict):
                            if "snapshot_id" in obj:
                                return {"status": "pending", "snapshot_id": obj["snapshot_id"], "data": []}
                            data_list.append(obj)
                    except json.JSONDecodeError:
                        continue
                return {"status": "completed", "data": data_list}

            except (requests.exceptions.ProxyError, requests.exceptions.ConnectionError, requests.exceptions.Timeout, requests.exceptions.SSLError) as e:
                last_error = str(e)
                logger.warning(f"Attempt {attempt+1}/{max_retries} failed: {type(e).__name__}")
                if attempt < max_retries - 1:
                    time.sleep(5 * (attempt + 1))  # 5s, 10s, 15s, 20s
                continue
            except Exception as e:
                last_error = str(e)
                logger.error(f"Unexpected error: {e}")
                break

        return {"status": "error", "error": last_error or "Unknown error", "data": []}

    def get_snapshot(self, snapshot_id: str) -> dict:
        """Poll for snapshot results (async scrape)."""
        try:
            response = requests.get(
                f"{BASE_URL}/snapshot/{snapshot_id}",
                headers=self.headers,
                timeout=60,
            )
            if response.status_code == 202:
                return {"status": "pending"}
            if response.status_code != 200:
                return {"status": "error", "error": f"HTTP {response.status_code}"}
            # Parse NDJSON
            data_list = []
            for line in response.text.strip().splitlines():
                line = line.strip()
                if not line:
                    continue
                try:
                    obj = json.loads(line)
                    if isinstance(obj, list):
                        data_list.extend(obj)
                    elif isinstance(obj, dict):
                        if obj.get("status") == "running":
                            return {"status": "pending"}
                        data_list.append(obj)
                except json.JSONDecodeError:
                    continue
            return {"status": "ready", "data": data_list} if data_list else {"status": "pending"}
        except Exception as e:
            logger.error(f"Snapshot fetch error: {e}")
            return {"status": "error", "error": str(e)}

    def scrape_and_wait(
        self,
        urls: list[str],
        platform: str,
        max_wait: int = 300,
        poll_interval: int = 5,
    ) -> dict:
        """Scrape profiles and wait for results."""
        result = self.scrape_profiles(urls, platform)

        if result["status"] == "completed":
            return result

        if result["status"] == "pending" and "snapshot_id" in result:
            snapshot_id = result["snapshot_id"]
            elapsed = 0
            while elapsed < max_wait:
                time.sleep(poll_interval)
                elapsed += poll_interval
                snap = self.get_snapshot(snapshot_id)
                if isinstance(snap, dict) and snap.get("status") == "ready":
                    return {"status": "completed", "data": snap.get("data", [])}
                elif isinstance(snap, list):
                    return {"status": "completed", "data": snap}

            return {"status": "timeout", "error": "Scrape timed out", "data": []}

        return result

    def validate_key(self) -> bool:
        """Quick check that the API key is valid (no scrape triggered)."""
        for attempt in range(3):
            try:
                resp = requests.get(
                    f"{BASE_URL}/snapshots",
                    headers=self.headers,
                    timeout=10,
                )
                return resp.status_code == 200
            except (requests.exceptions.ProxyError, requests.exceptions.ConnectionError, requests.exceptions.SSLError):
                if attempt < 2:
                    time.sleep(3)
                continue
            except Exception:
                return False
        return False


def normalize_instagram_data(raw: dict) -> dict:
    """Map Bright Data Instagram response fields to our schema."""
    # 实际 API 返回: account, profile_name, profile_url, profile_image_link,
    #                biography, followers, following, posts_count, avg_engagement,
    #                is_verified, category_name, posts[]
    username = raw.get("account") or raw.get("username") or ""
    url = (raw.get("profile_url") or raw.get("url") or f"https://www.instagram.com/{username}").rstrip("/").lower()
    engagement = _safe_float(raw.get("avg_engagement", 0)) * 100  # 0.0002 -> 0.02%

    # 从 posts 数组提取平均点赞/评论
    posts = raw.get("posts") or []
    avg_likes = 0
    avg_comments = 0
    if isinstance(posts, list) and len(posts) > 0:
        likes_list = [_safe_int(p.get("likes") or p.get("like_count", 0)) for p in posts if isinstance(p, dict)]
        comments_list = [_safe_int(p.get("comments") or p.get("comment_count", 0)) for p in posts if isinstance(p, dict)]
        if likes_list:
            avg_likes = sum(likes_list) / len(likes_list)
        if comments_list:
            avg_comments = sum(comments_list) / len(comments_list)

    return {
        "platform": "instagram",
        "username": username,
        "url": url,
        "display_name": raw.get("profile_name") or raw.get("full_name") or "",
        "avatar_url": raw.get("profile_image_link") or raw.get("profile_pic_url") or "",
        "bio": raw.get("biography") or "",
        "followers": _safe_int(raw.get("followers", 0)),
        "following": _safe_int(raw.get("following", 0)),
        "posts_count": _safe_int(raw.get("posts_count", 0)),
        "avg_likes": avg_likes,
        "avg_comments": avg_comments,
        "engagement_rate": round(engagement, 4),
        "country": raw.get("country") or "",
        "category": raw.get("category_name") or raw.get("business_category_name") or "",
        "is_verified": bool(raw.get("is_verified", False)),
        "raw_data": raw,
    }


def normalize_tiktok_data(raw: dict) -> dict:
    """Map Bright Data TikTok response fields to our schema."""
    # 实际 API 返回: account_id, nickname, url, profile_pic_url, biography,
    #                followers, following, videos_count, likes, like_count,
    #                digg_count, awg_engagement_rate, is_verified
    username = raw.get("account_id") or raw.get("username") or ""
    url = (raw.get("url") or f"https://www.tiktok.com/@{username}").rstrip("/").lower()
    videos = _safe_int(raw.get("videos_count", 0))
    total_likes = _safe_int(raw.get("likes") or raw.get("like_count", 0))
    engagement = _safe_float(raw.get("awg_engagement_rate", 0)) * 100  # 0.0085 -> 0.85%

    # 估算平均点赞数
    avg_likes = (total_likes / videos) if videos > 0 and total_likes > 0 else 0

    return {
        "platform": "tiktok",
        "username": username,
        "url": url,
        "display_name": raw.get("nickname") or "",
        "avatar_url": raw.get("profile_pic_url") or "",
        "bio": raw.get("biography") or "",
        "followers": _safe_int(raw.get("followers", 0)),
        "following": _safe_int(raw.get("following", 0)),
        "posts_count": videos,
        "avg_likes": round(avg_likes, 1),
        "avg_comments": 0,
        "avg_shares": _safe_float(raw.get("digg_count", 0)),
        "engagement_rate": round(engagement, 4),
        "country": raw.get("country") or "",
        "category": "",
        "is_verified": bool(raw.get("is_verified", False)),
        "raw_data": raw,
    }


def normalize_data(raw: dict, platform: str) -> dict:
    if platform == "instagram":
        return normalize_instagram_data(raw)
    return normalize_tiktok_data(raw)


def _safe_int(val) -> int:
    try:
        return int(float(val)) if val else 0
    except (ValueError, TypeError):
        return 0


def _safe_float(val) -> float:
    try:
        return float(val) if val else 0.0
    except (ValueError, TypeError):
        return 0.0
