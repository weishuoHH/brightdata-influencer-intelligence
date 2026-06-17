"""
KOL 量化评分模型
5 维度 × 20 分 = 满分 100
  1. 粉丝质量 (followers)
  2. 互动质量 (engagement)
  3. 内容质量 (content)
  4. 增长趋势 (growth)
  5. 商业价值 (business)
"""
import math


def calculate_kol_score(influencer_data: dict, all_influencers: list[dict] = None) -> dict:
    """
    Calculate KOL score for an influencer.

    Args:
        influencer_data: dict with keys like followers, engagement_rate, posts_count, avg_likes, etc.
        all_influencers: list of all influencers for percentile ranking (optional)

    Returns:
        dict with individual dimension scores, total score, level, and suggestion
    """
    scores = {
        "score_followers": _score_followers(influencer_data, all_influencers),
        "score_engagement": _score_engagement(influencer_data, all_influencers),
        "score_content": _score_content(influencer_data),
        "score_growth": _score_growth(influencer_data),
        "score_business": _score_business(influencer_data),
    }

    total = sum(scores.values())
    total = round(min(100, max(0, total)), 1)

    level = _get_level(total)
    suggestion = _get_suggestion(total, scores, influencer_data)

    return {
        "kol_score": total,
        "kol_level": level,
        "kol_suggestion": suggestion,
        **scores,
    }


def _score_followers(data: dict, all_data: list[dict] = None) -> float:
    """粉丝质量评分 (0-20): 粉丝量级 + 是否认证"""
    followers = data.get("followers", 0)
    is_verified = data.get("is_verified", False)

    # Logarithmic scale for follower count
    if followers <= 0:
        base = 0
    elif followers < 1000:
        base = 2
    elif followers < 10000:
        base = 5
    elif followers < 50000:
        base = 8
    elif followers < 100000:
        base = 11
    elif followers < 500000:
        base = 14
    elif followers < 1000000:
        base = 16
    elif followers < 5000000:
        base = 18
    else:
        base = 19

    # Verified bonus
    if is_verified:
        base = min(20, base + 2)

    return round(min(20, base), 1)


def _score_engagement(data: dict, all_data: list[dict] = None) -> float:
    """互动质量评分 (0-20): 互动率 + 平均互动量"""
    er = data.get("engagement_rate", 0)
    followers = data.get("followers", 1)
    avg_likes = data.get("avg_likes", 0)
    avg_comments = data.get("avg_comments", 0)

    # Engagement rate scoring (industry benchmarks)
    if er <= 0:
        # Estimate from raw numbers
        if followers > 0:
            er = ((avg_likes + avg_comments) / followers) * 100
        else:
            er = 0

    if er >= 8:
        er_score = 12
    elif er >= 5:
        er_score = 10
    elif er >= 3:
        er_score = 8
    elif er >= 1.5:
        er_score = 6
    elif er >= 0.8:
        er_score = 4
    elif er >= 0.3:
        er_score = 2
    else:
        er_score = 1

    # Absolute interaction volume bonus
    total_interactions = avg_likes + avg_comments
    if total_interactions >= 50000:
        vol_score = 8
    elif total_interactions >= 10000:
        vol_score = 6
    elif total_interactions >= 5000:
        vol_score = 5
    elif total_interactions >= 1000:
        vol_score = 4
    elif total_interactions >= 500:
        vol_score = 3
    elif total_interactions >= 100:
        vol_score = 2
    else:
        vol_score = 1

    return round(min(20, er_score + vol_score), 1)


def _score_content(data: dict) -> float:
    """内容质量评分 (0-20): 发帖频率 + 内容类型多样性"""
    posts = data.get("posts_count", 0)
    avg_likes = data.get("avg_likes", 0)
    avg_comments = data.get("avg_comments", 0)

    # Post volume score
    if posts >= 500:
        vol = 8
    elif posts >= 200:
        vol = 7
    elif posts >= 100:
        vol = 6
    elif posts >= 50:
        vol = 5
    elif posts >= 20:
        vol = 4
    elif posts >= 10:
        vol = 3
    else:
        vol = 1

    # Content consistency (average interaction relative to post count)
    if posts > 0 and avg_likes > 0:
        consistency = min(8, (avg_likes / posts) / 100)
    else:
        consistency = 2

    # Engagement per post quality
    if avg_comments > 0 and avg_likes > 0:
        comment_ratio = avg_comments / max(avg_likes, 1)
        quality = min(4, comment_ratio * 20)
    else:
        quality = 1

    return round(min(20, vol + consistency + quality), 1)


def _score_growth(data: dict) -> float:
    """增长趋势评分 (0-20): 基于粉丝量级与互动的比例关系推算"""
    followers = data.get("followers", 0)
    posts = data.get("posts_count", 0)
    avg_likes = data.get("avg_likes", 0)

    # Growth proxy: engagement relative to follower count
    if followers > 0 and avg_likes > 0:
        like_ratio = avg_likes / followers
        if like_ratio >= 0.15:
            growth = 14  # Very high engagement suggests rapid growth
        elif like_ratio >= 0.08:
            growth = 11
        elif like_ratio >= 0.04:
            growth = 9
        elif like_ratio >= 0.02:
            growth = 7
        elif like_ratio >= 0.01:
            growth = 5
        else:
            growth = 3
    else:
        growth = 3

    # Account maturity bonus (more posts = more established)
    if posts >= 100:
        maturity = 6
    elif posts >= 50:
        maturity = 5
    elif posts >= 20:
        maturity = 4
    else:
        maturity = 2

    return round(min(20, growth + maturity), 1)


def _score_business(data: dict) -> float:
    """商业价值评分 (0-20): 粉丝量级 + 认证状态 + 互动质量综合"""
    followers = data.get("followers", 0)
    is_verified = data.get("is_verified", False)
    er = data.get("engagement_rate", 0)
    category = (data.get("category") or "").lower()

    # Tier scoring
    if followers >= 1000000:
        tier = 8
    elif followers >= 500000:
        tier = 7
    elif followers >= 100000:
        tier = 6
    elif followers >= 50000:
        tier = 5
    elif followers >= 10000:
        tier = 4
    else:
        tier = 2

    # Verified bonus
    verify_bonus = 3 if is_verified else 0

    # High-value category bonus
    high_value_categories = [
        "fashion", "beauty", "tech", "fitness", "food", "travel",
        "lifestyle", "gaming", "education", "finance",
    ]
    cat_bonus = 3 if any(c in category for c in high_value_categories) else 1

    # Engagement quality bonus
    eng_bonus = min(6, int(er * 2)) if er > 0 else 1

    return round(min(20, tier + verify_bonus + cat_bonus + eng_bonus), 1)


def _get_level(score: float) -> str:
    if score >= 85:
        return "S"
    elif score >= 70:
        return "A"
    elif score >= 55:
        return "B"
    elif score >= 40:
        return "C"
    else:
        return "D"


def _get_suggestion(score: float, scores: dict, data: dict) -> str:
    level = _get_level(score)
    followers = data.get("followers", 0)
    er = data.get("engagement_rate", 0)

    if level == "S":
        return (
            "⭐ 顶级合作推荐！该 KOL 粉丝基数大、互动活跃、内容优质，"
            "建议优先建立长期合作关系，可作为品牌大使。"
        )
    elif level == "A":
        return (
            "✅ 优质合作对象。综合指标优秀，建议进行深度内容合作，"
            "可参与产品首发、联名活动等高价值项目。"
        )
    elif level == "B":
        # Check specific weaknesses
        weak_dims = []
        if scores.get("score_followers", 20) < 10:
            weak_dims.append("粉丝量级")
        if scores.get("score_engagement", 20) < 10:
            weak_dims.append("互动质量")
        if scores.get("score_content", 20) < 10:
            weak_dims.append("内容产出")

        base = "🔶 中等合作价值。"
        if weak_dims:
            base += f"短板维度：{'、'.join(weak_dims)}。"
        base += "建议用于中小规模推广或产品测评，先以小预算试投验证效果。"
        return base
    elif level == "C":
        return (
            "⚠️ 谨慎合作。该 KOL 综合评分偏低，可能存在互动率不足或粉丝质量问题。"
            "建议仅用于基础种草或置换合作，不建议大额投入。"
        )
    else:
        return (
            "❌ 不推荐合作。该账号数据表现较差，可能存在刷量嫌疑或账号活跃度极低，"
            "建议跳过该 KOL。"
        )
