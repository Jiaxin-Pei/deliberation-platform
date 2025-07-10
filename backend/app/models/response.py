from sqlalchemy import Column, String, Integer, ForeignKey, JSON, UUID, Boolean, DateTime
from sqlalchemy.orm import relationship
from .base import BaseModel

class Response(BaseModel):
    __tablename__ = "responses"

    deliberation_id = Column(UUID(as_uuid=True), ForeignKey("deliberations.id"))
    session_id = Column(String, nullable=False)  # Unique identifier for participant session
    vote = Column(String, nullable=False)  # The participant's vote
    opinion_text = Column(String)  # Optional open-text response
    response_metadata = Column(JSON, default={})  # Additional response data (e.g., time spent, device info)
    is_flagged = Column(Boolean, default=False)  # Whether the response is flagged as harmful
    flagged_by = Column(Integer, ForeignKey("users.id"), nullable=True)  # User who flagged this response
    flagged_at = Column(DateTime, nullable=True)  # When the response was flagged
    flag_reason = Column(String, nullable=True)  # Reason for flagging (optional)

    # Relationships
    deliberation = relationship("Deliberation", back_populates="responses")
    flagged_by_user = relationship("User", foreign_keys=[flagged_by]) 