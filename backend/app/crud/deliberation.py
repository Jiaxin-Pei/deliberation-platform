from typing import List, Optional, Dict, Any
from uuid import UUID
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
from ..models.deliberation import Deliberation, DeliberationStatus
from ..schemas.deliberation import DeliberationCreate, DeliberationUpdate
from ..models.response import Response
import re

def get_deliberation(db: Session, deliberation_id: UUID) -> Optional[Deliberation]:
    # print(f"[DEBUG CRUD] Fetching deliberation with ID: {deliberation_id}")
    result = db.query(
        Deliberation,
        func.count(Response.id).label('response_count')
    ).outerjoin(Response, Deliberation.id == Response.deliberation_id)\
     .filter(Deliberation.id == deliberation_id)\
     .group_by(Deliberation.id)\
     .first()
    
    if result:
        deliberation, response_count = result
        deliberation.response_count = response_count
        # print(f"[DEBUG CRUD] Found deliberation {deliberation_id}, title: {deliberation.title}, responses: {response_count}, config: {deliberation.config}")
        return deliberation
    
    # print(f"[DEBUG CRUD] Deliberation {deliberation_id} not found")
    return None

def get_deliberations(
    db: Session,
    creator_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100
) -> List[Deliberation]:
    # print(f"[DEBUG CRUD] Fetching deliberations list for creator {creator_id}, skip: {skip}, limit: {limit}")
    
    query = db.query(Deliberation)
    
    if creator_id is not None:
        query = query.filter(Deliberation.creator_id == creator_id)
    
    deliberations = query.order_by(desc(Deliberation.created_at)).offset(skip).limit(limit).all()
    # print(f"[DEBUG CRUD] Found {len(deliberations)} deliberations for creator {creator_id}")
    
    # Add response counts to each deliberation
    for delib in deliberations:
        response_count = db.query(func.count(Response.id)).filter(Response.deliberation_id == delib.id).scalar()
        delib.response_count = response_count
    
    return deliberations

def create_deliberation(
    db: Session,
    deliberation: DeliberationCreate,
    creator_id: int
) -> Deliberation:
    # print(f"[DEBUG CRUD] Creating new deliberation for creator {creator_id}")
    try:
        # Convert the Pydantic model to a dictionary
        raw_data = deliberation.model_dump()
        
        # Extract only the valid database fields
        deliberation_data = {
            'title': raw_data.get('title'),
            'description': raw_data.get('description'),
            'config': raw_data.get('config', {}),
            'creator_id': creator_id
        }
        
        # Ensure config exists
        if not deliberation_data['config']:
            deliberation_data['config'] = {}
            # print(f"[DEBUG CRUD] No config in deliberation data, initializing empty config")
        
        # Extract access control information from config and store in separate columns
        config = deliberation_data['config']
        access_control = config.get('accessControl', {})
        
        # Set access control in separate columns
        deliberation_data['access_type'] = 'public'
        deliberation_data['access_groups'] = []
        
        if access_control:
            access_type = access_control.get('type', 'public')
            if access_type in ['public', 'group_code', 'individual_participation_code']:
                deliberation_data['access_type'] = access_type
            
            groups = access_control.get('groups', [])
            if isinstance(groups, list):
                deliberation_data['access_groups'] = groups
        
        # Ensure config.modules is properly serialized by converting to dict
        if 'modules' in config:
            # Convert each module to a dictionary to ensure JSON serialization
            try:
                modules = config['modules']
                # print(f"[DEBUG CRUD] Processing {len(modules)} modules in deliberation config")
                serialized_modules = []
                
                for module in modules:
                    if isinstance(module, dict):
                        # Ensure type is a string value for JSON serialization
                        if 'type' in module and not isinstance(module['type'], str):
                            module['type'] = str(module['type'])
                        serialized_modules.append(module)
                    else:
                        # Convert other objects using their dictionary representation
                        module_dict = module if isinstance(module, dict) else module.__dict__
                        if 'type' in module_dict and not isinstance(module_dict['type'], str):
                            module_dict['type'] = str(module_dict['type'])
                        serialized_modules.append(module_dict)
                
                deliberation_data['config']['modules'] = serialized_modules
                # print(f"[DEBUG CRUD] Successfully processed {len(serialized_modules)} modules")
            except Exception as e:
                # print(f"[DEBUG CRUD] Error serializing modules: {e}")
                # Fallback to empty modules if serialization fails
                deliberation_data['config']['modules'] = []
        
        # Create the database record with only valid fields
        db_deliberation = Deliberation(**deliberation_data)
        db.add(db_deliberation)
        db.commit()
        db.refresh(db_deliberation)
        # print(f"[DEBUG CRUD] Successfully created deliberation with ID: {db_deliberation.id}")
        return db_deliberation
    except Exception as e:
        db.rollback()
        # print(f"[DEBUG CRUD] Failed to create deliberation: {e}")
        raise

def update_deliberation(
    db: Session,
    deliberation_id: UUID,
    deliberation: DeliberationUpdate
) -> Optional[Deliberation]:
    # print(f"[DEBUG CRUD] Updating deliberation with ID: {deliberation_id}")
    db_deliberation = get_deliberation(db, deliberation_id)
    if not db_deliberation:
        # print(f"[DEBUG CRUD] Deliberation {deliberation_id} not found for update")
        return None
    
    raw_update_data = deliberation.model_dump(exclude_unset=True)
    # print(f"[DEBUG CRUD] Update fields: {', '.join(raw_update_data.keys())}")
    
    # Extract only valid database fields
    valid_fields = ['title', 'description', 'config', 'status', 'access_type', 'access_groups']
    update_data = {field: value for field, value in raw_update_data.items() if field in valid_fields}
    
    # Extract access control information from config if present
    if 'config' in update_data:
        config = update_data['config']
        if isinstance(config, dict):
            access_control = config.get('accessControl', {})
            if access_control:
                # Update access control in separate columns
                access_type = access_control.get('type', 'public')
                if access_type in ['public', 'group_code', 'individual_participation_code']:
                    update_data['access_type'] = access_type
                
                groups = access_control.get('groups', [])
                if isinstance(groups, list):
                    update_data['access_groups'] = groups
    
    # Only set fields that exist on the model
    for field, value in update_data.items():
        if hasattr(db_deliberation, field):
            setattr(db_deliberation, field, value)
    
    db.commit()
    db.refresh(db_deliberation)
    # print(f"[DEBUG CRUD] Successfully updated deliberation {deliberation_id}")
    return db_deliberation

def delete_deliberation(db: Session, deliberation_id: UUID, force: bool = False) -> dict:
    """
    Delete a deliberation and all associated data.
    If the deliberation has responses, it will require confirmation (force=True)
    Returns a dictionary with status and message.
    """
    # print(f"[DEBUG CRUD] Attempting to delete deliberation {deliberation_id}, force={force}")
    # First check if the deliberation exists
    db_deliberation = get_deliberation(db, deliberation_id)
    if not db_deliberation:
        # print(f"[DEBUG CRUD] Deliberation {deliberation_id} not found for deletion")
        return {"success": False, "message": "Deliberation not found"}
    
    # Check if there are responses
    from app.models.response import Response
    response_count = db.query(func.count(Response.id)).filter(Response.deliberation_id == deliberation_id).scalar()
    # print(f"[DEBUG CRUD] Deliberation {deliberation_id} has {response_count} responses")
    
    # If there are responses and force is False, require confirmation
    if response_count > 0 and not force:
        # print(f"[DEBUG CRUD] Deletion cancelled - force required for deliberation with responses")
        return {
            "success": False, 
            "needs_confirmation": True,
            "response_count": response_count,
            "message": f"This deliberation has {response_count} responses. Set force=True to confirm deletion."
        }
    
    try:
        # First delete all associated responses
        responses_deleted = db.query(Response).filter(Response.deliberation_id == deliberation_id).delete()
        # print(f"[DEBUG CRUD] Deleted {responses_deleted} responses for deliberation {deliberation_id}")
        
        # Delete all participants
        from app.models.participant import Participant
        participants_deleted = db.query(Participant).filter(Participant.deliberation_id == deliberation_id).delete()
        # print(f"[DEBUG CRUD] Deleted {participants_deleted} participants for deliberation {deliberation_id}")
        
        # Then delete the deliberation
        db.delete(db_deliberation)
        # print(f"[DEBUG CRUD] Deleted deliberation {deliberation_id}")
        
        # Commit the transaction
        db.commit()
        # print(f"[DEBUG CRUD] Successfully completed deletion of deliberation {deliberation_id}")
        return {"success": True, "message": "Deliberation deleted successfully"}
    except Exception as e:
        db.rollback()
        # print(f"[DEBUG CRUD] Error deleting deliberation: {e}")
        return {"success": False, "message": f"Error deleting deliberation: {str(e)}"}

def update_deliberation_status(
    db: Session,
    deliberation_id: UUID,
    status: DeliberationStatus
) -> Optional[Deliberation]:
    # print(f"[DEBUG CRUD] Updating status of deliberation {deliberation_id} to {status}")
    db_deliberation = get_deliberation(db, deliberation_id)
    if not db_deliberation:
        # print(f"[DEBUG CRUD] Deliberation {deliberation_id} not found for status update")
        return None
    
    old_status = db_deliberation.status
    db_deliberation.status = status
    db.commit()
    db.refresh(db_deliberation)
    # print(f"[DEBUG CRUD] Successfully updated deliberation {deliberation_id} status from {old_status} to {status}")
    return db_deliberation

def duplicate_deliberation(
    db: Session,
    deliberation_id: UUID,
    creator_id: int
) -> Deliberation:
    """
    Duplicate an existing deliberation with all its settings.
    The new deliberation will have a modified title and be in draft status.
    """
    # print(f"[DEBUG CRUD] Duplicating deliberation {deliberation_id} for creator {creator_id}")
    
    # Get the original deliberation
    original_deliberation = get_deliberation(db, deliberation_id)
    if not original_deliberation:
        raise ValueError("Original deliberation not found")
    
    # Generate a new title with suffix
    new_title = generate_duplicate_title(db, original_deliberation.title, creator_id)
    
    # Create the duplicate deliberation data
    duplicate_data = {
        'title': new_title,
        'description': original_deliberation.description,
        'config': original_deliberation.config.copy() if original_deliberation.config else {},
        'creator_id': creator_id,
        'status': DeliberationStatus.DRAFT
    }
    
    try:
        db_deliberation = Deliberation(**duplicate_data)
        db.add(db_deliberation)
        db.commit()
        db.refresh(db_deliberation)
        # print(f"[DEBUG CRUD] Successfully duplicated deliberation with ID: {db_deliberation.id}")
        return db_deliberation
    except Exception as e:
        db.rollback()
        # print(f"[DEBUG CRUD] Failed to duplicate deliberation: {e}")
        raise

def generate_duplicate_title(db: Session, original_title: str, creator_id: int) -> str:
    """
    Generate a new title for a duplicated deliberation by appending a number suffix.
    Checks existing titles to ensure uniqueness.
    """
    # Get all existing titles for this creator
    existing_titles = db.query(Deliberation.title).filter(
        Deliberation.creator_id == creator_id
    ).all()
    existing_titles = [title[0] for title in existing_titles]
    
    # Extract base title and current suffix
    base_title = original_title
    suffix = 1
    
    # Check if the original title already has a suffix
    match = re.search(r'^(.+)\s*-\s*(\d+)$', original_title)
    if match:
        base_title = match.group(1).strip()
        suffix = int(match.group(2))
    
    # Find the next available suffix
    while True:
        new_title = f"{base_title} - {suffix}"
        if new_title not in existing_titles:
            return new_title
        suffix += 1 