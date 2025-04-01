from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID

from app.db.base_class import Base

class AccessCode(Base):
    id = Column(Integer, primary_key=True, index=True)
    code = Column(String, index=True, nullable=False)
    label = Column(String, nullable=True)
    is_used = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    used_at = Column(DateTime(timezone=True), nullable=True)
    
    # Foreign Keys
    deliberation_id = Column(UUID(as_uuid=True), ForeignKey("deliberation.id"), nullable=False)
    
    # Relationships
    deliberation = relationship("Deliberation", back_populates="access_codes") 