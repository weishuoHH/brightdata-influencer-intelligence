from sqlalchemy import Column, Integer, String, Float, DateTime, Text, Boolean, JSON
from sqlalchemy.sql import func
from backend.database import Base


class Setting(Base):
    __tablename__ = "settings"
    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(100), unique=True, index=True, nullable=False)
    value = Column(Text, nullable=False)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class Task(Base):
    __tablename__ = "tasks"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    platform = Column(String(20), nullable=False)  # instagram / tiktok
    urls = Column(JSON, nullable=False)  # list of profile URLs
    status = Column(String(20), default="pending")  # pending / running / completed / failed
    progress = Column(Integer, default=0)  # 0-100
    total_urls = Column(Integer, default=0)
    completed_urls = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    is_recurring = Column(Boolean, default=False)
    interval_minutes = Column(Integer, default=60)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class Influencer(Base):
    __tablename__ = "influencers"
    id = Column(Integer, primary_key=True, index=True)
    platform = Column(String(20), nullable=False)
    username = Column(String(200), nullable=False)
    url = Column(String(500), unique=True, nullable=False)
    display_name = Column(String(300), nullable=True)
    avatar_url = Column(String(500), nullable=True)
    bio = Column(Text, nullable=True)
    followers = Column(Integer, default=0)
    following = Column(Integer, default=0)
    posts_count = Column(Integer, default=0)
    avg_likes = Column(Float, default=0)
    avg_comments = Column(Float, default=0)
    avg_shares = Column(Float, default=0)
    engagement_rate = Column(Float, default=0)
    country = Column(String(100), nullable=True)
    category = Column(String(100), nullable=True)
    is_verified = Column(Boolean, default=False)
    # KOL Score
    kol_score = Column(Float, default=0)
    score_followers = Column(Float, default=0)
    score_engagement = Column(Float, default=0)
    score_content = Column(Float, default=0)
    score_growth = Column(Float, default=0)
    score_business = Column(Float, default=0)
    kol_level = Column(String(20), nullable=True)  # S/A/B/C/D
    kol_suggestion = Column(Text, nullable=True)
    # Raw data
    raw_data = Column(JSON, nullable=True)
    task_id = Column(Integer, nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class Post(Base):
    __tablename__ = "posts"
    id = Column(Integer, primary_key=True, index=True)
    platform = Column(String(20), nullable=False)
    post_url = Column(String(500), unique=True, nullable=False)
    influencer_url = Column(String(500), nullable=True)
    content_type = Column(String(50), nullable=True)  # image / video / reel / story
    caption = Column(Text, nullable=True)
    likes = Column(Integer, default=0)
    comments = Column(Integer, default=0)
    shares = Column(Integer, default=0)
    views = Column(Integer, default=0)
    hashtags = Column(JSON, nullable=True)
    posted_at = Column(DateTime, nullable=True)
    is_viral = Column(Boolean, default=False)
    raw_data = Column(JSON, nullable=True)
    task_id = Column(Integer, nullable=True)
    created_at = Column(DateTime, server_default=func.now())


class Competitor(Base):
    __tablename__ = "competitors"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    platform = Column(String(20), nullable=False)
    profile_url = Column(String(500), nullable=True)
    tracked_influencers = Column(JSON, nullable=True)  # list of influencer URLs
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, server_default=func.now())


class CompetitorCampaign(Base):
    __tablename__ = "competitor_campaigns"
    id = Column(Integer, primary_key=True, index=True)
    competitor_id = Column(Integer, nullable=False)
    influencer_url = Column(String(500), nullable=False)
    platform = Column(String(20), nullable=False)
    post_url = Column(String(500), nullable=True)
    campaign_type = Column(String(100), nullable=True)
    estimated_reach = Column(Integer, default=0)
    estimated_engagement = Column(Float, default=0)
    content_summary = Column(Text, nullable=True)
    detected_at = Column(DateTime, server_default=func.now())


class Alert(Base):
    __tablename__ = "alerts"
    id = Column(Integer, primary_key=True, index=True)
    level = Column(String(20), nullable=False)  # info / warning / error / success
    title = Column(String(300), nullable=False)
    message = Column(Text, nullable=True)
    source = Column(String(100), nullable=True)  # task / system / competitor
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, server_default=func.now())
