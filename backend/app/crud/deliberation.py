from typing import List, Optional, Dict, Any
from uuid import UUID
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
from ..models.deliberation import Deliberation, DeliberationStatus
from ..schemas.deliberation import DeliberationCreate, DeliberationUpdate
from ..models.response import Response

def get_deliberation(db: Session, deliberation_id: UUID) -> Optional[Deliberation]:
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
        return deliberation
    return None

def get_deliberations(
    db: Session,
    creator_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100
) -> List[Deliberation]:
    query = db.query(
        Deliberation,
        func.count(Response.id).label('response_count')
    ).outerjoin(Response, Deliberation.id == Response.deliberation_id)
    
    if creator_id is not None:
        query = query.filter(Deliberation.creator_id == creator_id)
    
    query = query.group_by(Deliberation.id).order_by(desc(Deliberation.created_at)).offset(skip).limit(limit)
    
    results = query.all()
    deliberations = []
    for deliberation, response_count in results:
        deliberation.response_count = response_count
        deliberations.append(deliberation)
    
    return deliberations

def create_deliberation(
    db: Session,
    deliberation: DeliberationCreate,
    creator_id: int
) -> Deliberation:
    try:
        # Convert the Pydantic model to a dictionary
        deliberation_data = deliberation.model_dump()
        deliberation_data['creator_id'] = creator_id
        
        # Ensure config exists
        if 'config' not in deliberation_data:
            deliberation_data['config'] = {}
        
        # Ensure config.modules is properly serialized by converting to dict
        if 'modules' in deliberation_data.get('config', {}):
            # Convert each module to a dictionary to ensure JSON serialization
            try:
                modules = deliberation_data['config']['modules']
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
            except Exception as e:
                print(f"Error serializing modules: {e}")
                # Fallback to empty modules if serialization fails
                deliberation_data['config']['modules'] = []
        
        db_deliberation = Deliberation(**deliberation_data)
        db.add(db_deliberation)
        db.commit()
        db.refresh(db_deliberation)
        return db_deliberation
    except Exception as e:
        db.rollback()
        print(f"Failed to create deliberation: {e}")
        raise

def update_deliberation(
    db: Session,
    deliberation_id: UUID,
    deliberation: DeliberationUpdate
) -> Optional[Deliberation]:
    db_deliberation = get_deliberation(db, deliberation_id)
    if not db_deliberation:
        return None
    
    update_data = deliberation.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_deliberation, field, value)
    
    db.commit()
    db.refresh(db_deliberation)
    return db_deliberation

def delete_deliberation(db: Session, deliberation_id: UUID, force: bool = False) -> dict:
    """
    Delete a deliberation and all associated data.
    If the deliberation has responses, it will require confirmation (force=True)
    Returns a dictionary with status and message.
    """
    # First check if the deliberation exists
    db_deliberation = get_deliberation(db, deliberation_id)
    if not db_deliberation:
        return {"success": False, "message": "Deliberation not found"}
    
    # Check if there are responses
    from app.models.response import Response
    response_count = db.query(func.count(Response.id)).filter(Response.deliberation_id == deliberation_id).scalar()
    
    # If there are responses and force is False, require confirmation
    if response_count > 0 and not force:
        return {
            "success": False, 
            "needs_confirmation": True,
            "message": f"This deliberation has {response_count} responses. Set force=True to confirm deletion."
        }
    
    try:
        # First delete all associated responses
        db.query(Response).filter(Response.deliberation_id == deliberation_id).delete()
        
        # Delete all participants
        from app.models.participant import Participant
        db.query(Participant).filter(Participant.deliberation_id == deliberation_id).delete()
        
        # Then delete the deliberation
        db.delete(db_deliberation)
        
        # Commit the transaction
        db.commit()
        return {"success": True, "message": "Deliberation deleted successfully"}
    except Exception as e:
        db.rollback()
        print(f"Error deleting deliberation: {e}")
        return {"success": False, "message": f"Error deleting deliberation: {str(e)}"}

def update_deliberation_status(
    db: Session,
    deliberation_id: UUID,
    status: DeliberationStatus
) -> Optional[Deliberation]:
    db_deliberation = get_deliberation(db, deliberation_id)
    if not db_deliberation:
        return None
    
    db_deliberation.status = status
    db.commit()
    db.refresh(db_deliberation)
    return db_deliberation 