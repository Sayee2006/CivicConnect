from sqlalchemy import Column, Integer, String, Text, DateTime, Float
from database import Base


class Complaint(Base):
    __tablename__ = "complaint"

    complaint_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=False)
    complaint_type = Column(String)
    description = Column(Text)
    photo = Column(Text)
    area = Column(String)
    location = Column(Text)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    date_raised = Column(DateTime)
    status = Column(String)
    action_taken = Column(Text, nullable=True)
    resolution_date = Column(DateTime, nullable=True)


class HelpRequest(Base):
    __tablename__ = "help_request"

    help_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=False)
    name = Column(String, nullable=False)
    email = Column(String, nullable=False)
    category = Column(String, nullable=False)
    subject = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    date_created = Column(DateTime, nullable=False)
    status = Column(String, nullable=False, default="Pending")
    admin_reply = Column(Text, nullable=True)
