from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from .database import Base


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    instagram_accounts = relationship("InstagramAccount", back_populates="owner")


class BufferConnection(Base):
    __tablename__ = "buffer_connections"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, unique=True, index=True)
    buffer_account_id = Column(String(255), nullable=False)
    account_email = Column(String(255))
    access_token_encrypted = Column(Text, nullable=False)
    refresh_token_encrypted = Column(Text)
    token_expires_at = Column(DateTime)
    scopes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class BufferOAuthState(Base):
    __tablename__ = "buffer_oauth_states"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    state_hash = Column(String(64), nullable=False, unique=True, index=True)
    code_verifier_encrypted = Column(Text, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class InstagramAccount(Base):
    __tablename__ = "instagram_accounts"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    username = Column(String(120), nullable=False)
    profile_picture_url = Column(Text)
    status = Column(String(30), default="demo")
    access_token_encrypted = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    owner = relationship("User", back_populates="instagram_accounts")
    posts = relationship("Post", back_populates="account")


class Post(Base):
    __tablename__ = "posts"
    id = Column(Integer, primary_key=True)
    account_id = Column(Integer, ForeignKey("instagram_accounts.id"), nullable=False, index=True)
    caption = Column(Text, default="")
    status = Column(String(30), default="draft", index=True)
    media_type = Column(String(30), default="image")
    media_url = Column(Text)
    scheduled_at = Column(DateTime)
    published_at = Column(DateTime)
    likes = Column(Integer, default=0)
    comments = Column(Integer, default=0)
    reach = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    account = relationship("InstagramAccount", back_populates="posts")


class PostComment(Base):
    __tablename__ = "post_comments"
    id = Column(Integer, primary_key=True)
    post_id = Column(Integer, ForeignKey("posts.id"), nullable=False, index=True)
    author_name = Column(String(120), nullable=False)
    author_username = Column(String(120), nullable=False)
    text = Column(Text, nullable=False)
    sentiment = Column(String(20), default="neutral")
    workflow_status = Column(String(30), default="pending", index=True)
    response_draft = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)


class Conversation(Base):
    __tablename__ = "conversations"
    id = Column(Integer, primary_key=True)
    account_id = Column(Integer, ForeignKey("instagram_accounts.id"), nullable=False, index=True)
    customer_name = Column(String(120), nullable=False)
    customer_username = Column(String(120), nullable=False)
    status = Column(String(30), default="open")
    last_message = Column(Text)
    unread = Column(Boolean, default=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class Message(Base):
    __tablename__ = "messages"
    id = Column(Integer, primary_key=True)
    conversation_id = Column(Integer, ForeignKey("conversations.id"), nullable=False, index=True)
    direction = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    sentiment = Column(String(20))
    created_at = Column(DateTime, default=datetime.utcnow)


class Lead(Base):
    __tablename__ = "leads"
    id = Column(Integer, primary_key=True)
    account_id = Column(Integer, ForeignKey("instagram_accounts.id"), nullable=False, index=True)
    username = Column(String(120), nullable=False)
    product_interest = Column(String(255))
    category = Column(String(80), default="Purchase intent")
    stage = Column(String(40), default="New Lead", index=True)
    follow_up_date = Column(DateTime)
    notes = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class AutomationRule(Base):
    __tablename__ = "automation_rules"
    id = Column(Integer, primary_key=True)
    account_id = Column(Integer, ForeignKey("instagram_accounts.id"), nullable=False, index=True)
    name = Column(String(160), nullable=False)
    trigger_keywords = Column(Text, nullable=False)
    response_template = Column(Text, nullable=False)
    active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class AIGeneration(Base):
    __tablename__ = "ai_generations"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    generation_type = Column(String(40), nullable=False)
    prompt = Column(Text)
    result = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class PostQualityAnalysis(Base):
    __tablename__ = "post_quality_analyses"
    id = Column(Integer, primary_key=True)
    post_id = Column(Integer, ForeignKey("posts.id"), nullable=False, index=True)
    score = Column(Integer, nullable=False)
    details = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)

