from datetime import datetime, timezone
from typing import Optional

from pydantic import AnyHttpUrl, BaseModel, ConfigDict, EmailStr, Field, field_serializer


class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class BufferScheduleRequest(BaseModel):
    channel_id: str = Field(min_length=1, max_length=255)
    text: str = Field(min_length=1, max_length=5000)
    due_at: datetime
    media_url: AnyHttpUrl
    media_type: str = Field(default="image", pattern="^(image|video)$")


class AccountCreate(BaseModel):
    username: str
    profile_picture_url: Optional[str] = None
    status: str = "demo"


class PostCreate(BaseModel):
    account_id: int
    caption: str = ""
    status: str = "draft"
    media_type: str = "image"
    media_url: Optional[str] = None
    scheduled_at: Optional[datetime] = None


class PostResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    account_id: int
    caption: str
    status: str
    media_type: str
    media_url: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    published_at: Optional[datetime] = None
    likes: Optional[int] = None
    comments: Optional[int] = None
    reach: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    @field_serializer("scheduled_at", "published_at", "created_at", "updated_at")
    def serialize_utc_datetime(self, value: Optional[datetime]) -> Optional[datetime]:
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)


class LeadCreate(BaseModel):
    account_id: int
    username: str
    product_interest: Optional[str] = None
    category: str = "Purchase intent"
    stage: str = "New Lead"
    follow_up_date: Optional[datetime] = None
    notes: Optional[str] = None


class LeadUpdate(BaseModel):
    stage: Optional[str] = None
    notes: Optional[str] = None
    follow_up_date: Optional[datetime] = None
    assigned_team_member: Optional[str] = None


class ConversationUpdate(BaseModel):
    status: str = Field(pattern="^(open|closed)$")


class RuleCreate(BaseModel):
    account_id: int
    name: str
    trigger_keywords: str
    response_template: str
    active: bool = True


class AIGenerateRequest(BaseModel):
    generation_type: str = "caption"
    topic: str = ""
    niche: str = ""
    audience: str = ""
    question: str = Field(default="", max_length=2000)
    tone: str = "friendly"
    language: str = "English"
    caption: str = ""
    previous_options: list[str] = Field(default_factory=list, max_length=5)


class PostCommentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    post_id: int
    author_name: str
    author_username: str
    text: str
    sentiment: str
    workflow_status: str
    response_draft: Optional[str] = None
    created_at: datetime


class CommentReplyUpdate(BaseModel):
    response_draft: str = Field(min_length=1, max_length=2000)


class QualityAnalysisResult(BaseModel):
    caption_relevance: int = Field(ge=0, le=100)
    hashtag_relevance: int = Field(ge=0, le=100)
    caption_feedback: str
    hashtag_feedback: str
    missing_information: list[str] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)
    suggested_caption: str = ""


class QualityAnalysisRequest(BaseModel):
    caption: str = Field(default="", max_length=5000)
    post_context: str = Field(default="", max_length=2000)

