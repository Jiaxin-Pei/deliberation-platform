from sqlalchemy import Column, String, Integer, ForeignKey, Boolean, DateTime, UUID
from sqlalchemy.orm import relationship
from datetime import datetime
from .base import BaseModel

class Participant(BaseModel):
    __tablename__ = "participants"

    deliberation_id = Column(UUID(as_uuid=True), ForeignKey("deliberations.id"))
    email = Column(String, nullable=False)
    full_name = Column(String)
    has_responded = Column(Boolean, default=False)
    responded_at = Column(DateTime)
    participation_code = Column(String, unique=True)
    is_active = Column(Boolean, default=True)

    # Relationships
    deliberation = relationship("Deliberation", back_populates="participants") 