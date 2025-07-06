from typing import List, Optional, Tuple, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import desc, func, or_, and_
import secrets
from datetime import datetime
from uuid import UUID

from ..models.participant import Participant
from ..schemas.participant import (
    ParticipantCreate,
    ParticipantUpdate,
    ParticipantBatchCreate,
    ParticipantBatchUpdate,
    ParticipantBatchDelete,
    ParticipantCodeRegeneration,
    ParticipantSearchFilter,
    ParticipantBatchResult,
    CodeGenerationPreference
)
from ..utils.participation_code import (
    generate_participation_code,
    generate_multiple_participation_codes,
    CodeGenerationConfig,
    DEFAULT_CONFIG
)

def get_participant(db: Session, participant_id: int) -> Optional[Participant]:
    return db.query(Participant).filter(Participant.id == participant_id).first()

def get_participant_by_code(db: Session, deliberation_id: UUID, participation_code: str) -> Optional[Participant]:
    """Get a participant by their participation code within a specific deliberation."""
    return db.query(Participant).filter(
        Participant.deliberation_id == deliberation_id,
        Participant.participation_code == participation_code
    ).first()

def get_participant_by_token(db: Session, token: str) -> Optional[Participant]:
    return db.query(Participant).filter(Participant.participation_code == token).first()

def get_participants(
    db: Session,
    deliberation_id: UUID,
    skip: int = 0,
    limit: int = 100,
    search_filter: Optional[ParticipantSearchFilter] = None
) -> Tuple[List[Participant], int]:
    """
    Get participants with optional filtering and pagination.
    
    Returns:
        Tuple of (participants, total_count)
    """
    query = db.query(Participant).filter(Participant.deliberation_id == deliberation_id)
    
    # Apply search filters
    if search_filter:
        if search_filter.email:
            query = query.filter(Participant.email.ilike(f"%{search_filter.email}%"))
        if search_filter.full_name:
            query = query.filter(Participant.full_name.ilike(f"%{search_filter.full_name}%"))
        if search_filter.has_responded is not None:
            query = query.filter(Participant.has_responded == search_filter.has_responded)
        if search_filter.is_active is not None:
            query = query.filter(Participant.is_active == search_filter.is_active)
        if search_filter.participation_code:
            query = query.filter(Participant.participation_code.ilike(f"%{search_filter.participation_code}%"))
    
    # Get total count before pagination
    total_count = query.count()
    
    # Apply pagination and ordering
    participants = query.order_by(desc(Participant.created_at))\
        .offset(skip)\
        .limit(limit)\
        .all()
    
    return participants, total_count

def create_participant(
    db: Session,
    participant: ParticipantCreate,
    deliberation_id: UUID
) -> Participant:
    """Create a single participant with optional code generation."""
    participation_code = None
    
    if participant.participation_code:
        # Use provided code
        participation_code = participant.participation_code
    elif participant.generate_code:
        # Generate code based on configuration
        code_config = DEFAULT_CONFIG
        if participant.code_config:
            code_config = CodeGenerationConfig(
                length=participant.code_config.length,
                use_letters=participant.code_config.use_letters,
                use_numbers=participant.code_config.use_numbers,
                use_lowercase=participant.code_config.use_lowercase,
                use_uppercase=participant.code_config.use_uppercase,
                custom_chars=participant.code_config.custom_chars,
                exclude_chars=participant.code_config.exclude_chars
            )
        participation_code = generate_participation_code(code_config, db)
    
    db_participant = Participant(
        email=participant.email,
        full_name=participant.full_name,
        deliberation_id=deliberation_id,
        is_active=participant.is_active,
        participation_code=participation_code
    )
    
    db.add(db_participant)
    db.commit()
    db.refresh(db_participant)
    return db_participant

def create_participants_batch(
    db: Session,
    batch_data: ParticipantBatchCreate
) -> ParticipantBatchResult:
    """Create multiple participants in batch."""
    created_participants = []
    errors = []
    
    try:
        # Validate deliberation_id
        if not batch_data.deliberation_id:
            return ParticipantBatchResult(
                success_count=0,
                failed_count=0,
                created_participants=[],
                errors=["Deliberation ID is required"]
            )
        
        # Input validation
        if not batch_data.emails:
            return ParticipantBatchResult(
                success_count=0,
                failed_count=0,
                created_participants=[],
                errors=["No emails provided"]
            )
        
        # Check for existing participants with same emails
        existing_emails = set(
            email[0] for email in db.query(Participant.email)
            .filter(
                Participant.deliberation_id == batch_data.deliberation_id,
                Participant.email.in_(batch_data.emails)
            )
            .all()
        )
        
        # Filter out existing emails
        new_emails = [email for email in batch_data.emails if email not in existing_emails]
        if len(new_emails) != len(batch_data.emails):
            skipped_count = len(batch_data.emails) - len(new_emails)
            errors.append(f"Skipped {skipped_count} participants that already exist")
        
        if not new_emails:
            return ParticipantBatchResult(
                success_count=0,
                failed_count=len(batch_data.emails),
                created_participants=[],
                errors=errors + ["All provided participants already exist"]
            )
        
        # Generate participation codes if needed
        participation_codes = []
        if batch_data.generate_codes:
            try:
                code_config = DEFAULT_CONFIG
                if batch_data.code_config:
                    code_config = CodeGenerationConfig(
                        length=batch_data.code_config.length,
                        use_letters=batch_data.code_config.use_letters,
                        use_numbers=batch_data.code_config.use_numbers,
                        use_lowercase=batch_data.code_config.use_lowercase,
                        use_uppercase=batch_data.code_config.use_uppercase,
                        custom_chars=batch_data.code_config.custom_chars,
                        exclude_chars=batch_data.code_config.exclude_chars
                    )
                
                participation_codes = generate_multiple_participation_codes(
                    code_config, db, len(new_emails)
                )
            except Exception as e:
                error_msg = f"Failed to generate participation codes: {str(e)}"
                errors.append(error_msg)
                return ParticipantBatchResult(
                    success_count=0,
                    failed_count=len(batch_data.emails),
                    created_participants=[],
                    errors=errors
                )
        
        # Create participants
        for i, email in enumerate(new_emails):
            try:
                full_name = None
                if batch_data.full_names and i < len(batch_data.full_names):
                    full_name = batch_data.full_names[i]
                
                participation_code = None
                if participation_codes and i < len(participation_codes):
                    participation_code = participation_codes[i]
                
                db_participant = Participant(
                    email=email,
                    full_name=full_name,
                    deliberation_id=batch_data.deliberation_id,
                    is_active=True,
                    participation_code=participation_code
                )
                
                db.add(db_participant)
                db.flush()  # Flush to get the ID but don't commit yet
                db.refresh(db_participant)
                created_participants.append(db_participant)
                
            except Exception as e:
                error_msg = f"Failed to create participant {email}: {str(e)}"
                errors.append(error_msg)
                db.rollback()
                continue
        
        # Commit all successful creations
        if created_participants:
            try:
                db.commit()
            except Exception as e:
                db.rollback()
                return ParticipantBatchResult(
                    success_count=0,
                    failed_count=len(batch_data.emails),
                    created_participants=[],
                    errors=[f"Failed to commit batch creation: {str(e)}"]
                )
        
        return ParticipantBatchResult(
            success_count=len(created_participants),
            failed_count=len(batch_data.emails) - len(created_participants),
            created_participants=created_participants,
            errors=errors
        )
        
    except Exception as e:
        db.rollback()
        return ParticipantBatchResult(
            success_count=0,
            failed_count=len(batch_data.emails) if batch_data.emails else 0,
            created_participants=[],
            errors=[f"Batch creation failed: {str(e)}"]
        )

def validate_participants_batch(
    db: Session,
    batch_data: ParticipantBatchCreate
) -> ParticipantBatchResult:
    """Validate participants for batch creation without actually creating them."""
    errors = []
    
    try:
        # Validate deliberation_id
        if not batch_data.deliberation_id:
            return ParticipantBatchResult(
                success_count=0,
                failed_count=0,
                created_participants=[],
                errors=["Deliberation ID is required"]
            )
        
        # Input validation
        if not batch_data.emails:
            return ParticipantBatchResult(
                success_count=0,
                failed_count=0,
                created_participants=[],
                errors=["No emails provided"]
            )
        
        # Check for existing participants with same emails
        existing_emails = set(
            email[0] for email in db.query(Participant.email)
            .filter(
                Participant.deliberation_id == batch_data.deliberation_id,
                Participant.email.in_(batch_data.emails)
            )
            .all()
        )
        
        # Filter out existing emails
        new_emails = [email for email in batch_data.emails if email not in existing_emails]
        existing_count = len(batch_data.emails) - len(new_emails)
        
        if existing_count > 0:
            errors.append(f"{existing_count} participant(s) already exist: {', '.join(existing_emails)}")
        
        if not new_emails:
            return ParticipantBatchResult(
                success_count=0,
                failed_count=len(batch_data.emails),
                created_participants=[],
                errors=errors + ["All provided participants already exist"]
            )
        
        # Validate code generation if needed
        if batch_data.generate_codes:
            try:
                code_config = DEFAULT_CONFIG
                if batch_data.code_config:
                    code_config = CodeGenerationConfig(
                        length=batch_data.code_config.length,
                        use_letters=batch_data.code_config.use_letters,
                        use_numbers=batch_data.code_config.use_numbers,
                        use_lowercase=batch_data.code_config.use_lowercase,
                        use_uppercase=batch_data.code_config.use_uppercase,
                        custom_chars=batch_data.code_config.custom_chars,
                        exclude_chars=batch_data.code_config.exclude_chars
                    )
                
                # Test if we can generate the required number of codes
                # We don't actually generate them, just validate the config
                char_set = code_config.get_character_set()
                if len(char_set) ** code_config.length < len(new_emails):
                    errors.append("Code generation configuration cannot generate enough unique codes")
                
            except Exception as e:
                errors.append(f"Invalid code generation configuration: {str(e)}")
        
        return ParticipantBatchResult(
            success_count=len(new_emails),
            failed_count=existing_count,
            created_participants=[],  # We don't create participants in validation
            errors=errors
        )
        
    except Exception as e:
        return ParticipantBatchResult(
            success_count=0,
            failed_count=len(batch_data.emails) if batch_data.emails else 0,
            created_participants=[],
            errors=[f"Batch validation failed: {str(e)}"]
        )

def update_participant(
    db: Session,
    participant_id: int,
    participant: ParticipantUpdate
) -> Optional[Participant]:
    db_participant = get_participant(db, participant_id)
    if not db_participant:
        return None
    
    update_data = participant.model_dump(exclude_unset=True)
    
    for field, value in update_data.items():
        setattr(db_participant, field, value)
    
    db.commit()
    db.refresh(db_participant)
    return db_participant

def update_participants_batch(
    db: Session,
    batch_data: ParticipantBatchUpdate
) -> ParticipantBatchResult:
    """Update multiple participants in batch."""
    updated_participants = []
    errors = []
    
    try:
        # Get all participants to update
        participants = db.query(Participant).filter(
            Participant.id.in_(batch_data.participant_ids)
        ).all()
        
        if len(participants) != len(batch_data.participant_ids):
            found_ids = [p.id for p in participants]
            missing_ids = [pid for pid in batch_data.participant_ids if pid not in found_ids]
            errors.append(f"Participants not found: {missing_ids}")
        
        # Update each participant
        update_data = batch_data.updates.model_dump(exclude_unset=True)
        
        for participant in participants:
            try:
                for field, value in update_data.items():
                    setattr(participant, field, value)
                
                db.commit()
                db.refresh(participant)
                updated_participants.append(participant)
                
            except Exception as e:
                errors.append(f"Failed to update participant {participant.id}: {str(e)}")
                db.rollback()
        
        return ParticipantBatchResult(
            success_count=len(updated_participants),
            failed_count=len(batch_data.participant_ids) - len(updated_participants),
            updated_participants=updated_participants,
            errors=errors
        )
        
    except Exception as e:
        db.rollback()
        return ParticipantBatchResult(
            success_count=0,
            failed_count=len(batch_data.participant_ids),
            updated_participants=[],
            errors=[f"Batch update failed: {str(e)}"]
        )

def delete_participant(db: Session, participant_id: int) -> bool:
    db_participant = get_participant(db, participant_id)
    if not db_participant:
        return False
    
    db.delete(db_participant)
    db.commit()
    return True

def delete_participants_batch(
    db: Session,
    batch_data: ParticipantBatchDelete
) -> ParticipantBatchResult:
    """Delete multiple participants in batch."""
    deleted_count = 0
    errors = []
    
    try:
        # Get all participants to delete
        participants = db.query(Participant).filter(
            Participant.id.in_(batch_data.participant_ids)
        ).all()
        
        if len(participants) != len(batch_data.participant_ids):
            found_ids = [p.id for p in participants]
            missing_ids = [pid for pid in batch_data.participant_ids if pid not in found_ids]
            errors.append(f"Participants not found: {missing_ids}")
        
        # Delete each participant
        for participant in participants:
            try:
                db.delete(participant)
                db.commit()
                deleted_count += 1
                
            except Exception as e:
                errors.append(f"Failed to delete participant {participant.id}: {str(e)}")
                db.rollback()
        
        return ParticipantBatchResult(
            success_count=deleted_count,
            failed_count=len(batch_data.participant_ids) - deleted_count,
            errors=errors
        )
        
    except Exception as e:
        db.rollback()
        return ParticipantBatchResult(
            success_count=0,
            failed_count=len(batch_data.participant_ids),
            errors=[f"Batch delete failed: {str(e)}"]
        )

def regenerate_participation_codes(
    db: Session,
    regeneration_data: ParticipantCodeRegeneration
) -> ParticipantBatchResult:
    """Regenerate participation codes for multiple participants."""
    updated_participants = []
    errors = []
    
    try:
        # Get all participants
        participants = db.query(Participant).filter(
            Participant.id.in_(regeneration_data.participant_ids)
        ).all()
        
        if len(participants) != len(regeneration_data.participant_ids):
            found_ids = [p.id for p in participants]
            missing_ids = [pid for pid in regeneration_data.participant_ids if pid not in found_ids]
            errors.append(f"Participants not found: {missing_ids}")
        
        # Generate new codes
        code_config = DEFAULT_CONFIG
        if regeneration_data.code_config:
            code_config = CodeGenerationConfig(
                length=regeneration_data.code_config.length,
                use_letters=regeneration_data.code_config.use_letters,
                use_numbers=regeneration_data.code_config.use_numbers,
                use_lowercase=regeneration_data.code_config.use_lowercase,
                use_uppercase=regeneration_data.code_config.use_uppercase,
                custom_chars=regeneration_data.code_config.custom_chars,
                exclude_chars=regeneration_data.code_config.exclude_chars
            )
        
        try:
            new_codes = generate_multiple_participation_codes(
                code_config, db, len(participants)
            )
        except ValueError as e:
            return ParticipantBatchResult(
                success_count=0,
                failed_count=len(regeneration_data.participant_ids),
                errors=[f"Failed to generate participation codes: {str(e)}"]
            )
        
        # Update participants with new codes
        for i, participant in enumerate(participants):
            try:
                participant.participation_code = new_codes[i]
                db.commit()
                db.refresh(participant)
                updated_participants.append(participant)
                
            except Exception as e:
                errors.append(f"Failed to update participation code for participant {participant.id}: {str(e)}")
                db.rollback()
        
        return ParticipantBatchResult(
            success_count=len(updated_participants),
            failed_count=len(regeneration_data.participant_ids) - len(updated_participants),
            updated_participants=updated_participants,
            errors=errors
        )
        
    except Exception as e:
        db.rollback()
        return ParticipantBatchResult(
            success_count=0,
            failed_count=len(regeneration_data.participant_ids),
            errors=[f"Code regeneration failed: {str(e)}"]
        )

def mark_participant_responded(
    db: Session,
    participant_id: int
) -> Optional[Participant]:
    db_participant = get_participant(db, participant_id)
    if not db_participant:
        return None
    
    db_participant.has_responded = True
    db_participant.responded_at = datetime.utcnow()
    db.commit()
    db.refresh(db_participant)
    return db_participant

def get_participant_stats(
    db: Session,
    deliberation_id: UUID
) -> Dict[str, Any]:
    """Get statistics about participants for a deliberation."""
    total_participants = db.query(Participant).filter(
        Participant.deliberation_id == deliberation_id
    ).count()
    
    responded_participants = db.query(Participant).filter(
        Participant.deliberation_id == deliberation_id,
        Participant.has_responded == True
    ).count()
    
    active_participants = db.query(Participant).filter(
        Participant.deliberation_id == deliberation_id,
        Participant.is_active == True
    ).count()
    
    return {
        "total_participants": total_participants,
        "responded_participants": responded_participants,
        "active_participants": active_participants,
        "response_rate": (responded_participants / total_participants * 100) if total_participants > 0 else 0
    } 