from sqlalchemy import Column, String, Integer, ForeignKey, JSON, UUID
from sqlalchemy.orm import relationship
from .base import BaseModel

class Response(BaseModel):
    __tablename__ = "responses"

    deliberation_id = Column(UUID(as_uuid=True), ForeignKey("deliberations.id"))
    session_id = Column(String, nullable=False)  # Unique identifier for participant session
    vote = Column(String, nullable=False)  # The participant's vote
    opinion_text = Column(String)  # Optional open-text response
    response_metadata = Column(JSON, default={})  # Additional response data (e.g., time spent, device info)

    # Relationships
    deliberation = relationship("Deliberation", back_populates="responses") 