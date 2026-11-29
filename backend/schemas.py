from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class ComplaintCreate(BaseModel):
    user_id: int
    complaint_type: str
    description: str
    photo: Optional[str] = None
    area: str
    location: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class ComplaintResponse(BaseModel):
    complaint_id: int
    user_id: int
    complaint_type: str
    description: str
    photo: Optional[str] = None
    area: str
    location: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    date_raised: datetime
    status: str
    action_taken: Optional[str] = None
    resolution_date: Optional[datetime] = None

    class Config:
        from_attributes = True


class ComplaintStatusUpdate(BaseModel):
    status: str
    action_taken: Optional[str] = None


class HelpRequestCreate(BaseModel):
    user_id: int
    name: str
    email: str
    category: str
    subject: str
    message: str


class HelpRequestResponse(BaseModel):
    help_id: int
    user_id: int
    name: str
    email: str
    category: str
    subject: str
    message: str
    date_created: datetime
    status: str
    admin_reply: Optional[str] = None

    class Config:
        from_attributes = True


class HelpRequestStatusUpdate(BaseModel):
    status: str
    admin_reply: Optional[str] = None


class AnnouncementCreate(BaseModel):
    title: str
    description: str
    area: Optional[str] = None
    firebase_uid: Optional[str] = None


class AnnouncementUpdate(BaseModel):
    title: str
    description: str
    area: Optional[str] = None
    firebase_uid: Optional[str] = None


class AnnouncementResponse(BaseModel):
    announcement_id: int
    authority_id: Optional[int] = None
    title: str
    description: str
    date: datetime
    area: Optional[str] = None
    status: Optional[str] = None

    class Config:
        from_attributes = True
