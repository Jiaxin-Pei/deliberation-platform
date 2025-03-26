from sqlalchemy import Column, String, Integer, ForeignKey, Boolean, JSON, Enum, UUID
from sqlalchemy.orm import relationship
import enum
import uuid
from .base import BaseModel

class DeliberationStatus(str, enum.Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"

class Deliberation(BaseModel):
    __tablename__ = "deliberations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String, nullable=False)
    description = Column(String)
    status = Column(Enum(DeliberationStatus), default=DeliberationStatus.DRAFT)
    config = Column(JSON, default={"modules": [], "totalPages": 1})
    
    # Foreign keys
    creator_id = Column(Integer, ForeignKey("users.id"))
    
    # Relationships
    creator = relationship("User", back_populates="deliberations")
    responses = relationship("Response", back_populates="deliberation", cascade="all, delete-orphan")
    participants = relationship("Participant", back_populates="deliberation", cascade="all, delete-orphan") 