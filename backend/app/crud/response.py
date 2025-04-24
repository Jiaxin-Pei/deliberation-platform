from typing import List, Optional, Any
from sqlalchemy.orm import Session
from sqlalchemy import desc
from ..models.response import Response
from ..schemas.response import ResponseCreate, ResponseUpdate

def get_response(db: Session, response_id: int) -> Optional[Response]:
    return db.query(Response).filter(Response.id == response_id).first()

def get_responses(
    db: Session,
    deliberation_id: int,
    skip: int = 0,
    limit: int = 100
) -> List[Response]:
    return db.query(Response)\
        .filter(Response.deliberation_id == deliberation_id)\
        .order_by(desc(Response.created_at))\
        .offset(skip)\
        .limit(limit)\
        .all()

def get_all_responses(
    db: Session,
    deliberation_id: int
) -> List[Response]:
    """Get all responses for a deliberation without pagination (for export)."""
    return db.query(Response)\
        .filter(Response.deliberation_id == deliberation_id)\
        .order_by(desc(Response.created_at))\
        .all()

def create_response(
    db: Session,
    response: ResponseCreate
) -> Response:
    response_data = response.model_dump()
    db_response = Response(**response_data)
    db.add(db_response)
    db.commit()
    db.refresh(db_response)
    return db_response

def update_response(
    db: Session,
    response_id: int,
    response: ResponseUpdate
) -> Optional[Response]:
    db_response = get_response(db, response_id)
    if not db_response:
        return None
    
    update_data = response.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_response, field, value)
    
    db.commit()
    db.refresh(db_response)
    return db_response

def delete_response(db: Session, response_id: int) -> bool:
    db_response = get_response(db, response_id)
    if not db_response:
        return False
    
    db.delete(db_response)
    db.commit()
    return True

def get_deliberation_stats(db: Session, deliberation_id: int) -> dict:
    responses = get_responses(db, deliberation_id)
    total_responses = len(responses)
    
    # Count votes
    vote_counts = {}
    for response in responses:
        vote_counts[response.vote] = vote_counts.get(response.vote, 0) + 1
    
    # Calculate percentages
    vote_percentages = {}
    for vote, count in vote_counts.items():
        vote_percentages[vote] = (count / total_responses) * 100 if total_responses > 0 else 0
    
    return {
        "total_responses": total_responses,
        "vote_counts": vote_counts,
        "vote_percentages": vote_percentages
    }

def get_response_by_session(
    db: Session,
    deliberation_id: int,
    session_id: str
) -> Optional[Response]:
    return db.query(Response)\
        .filter(
            Response.deliberation_id == deliberation_id,
            Response.session_id == session_id
        )\
        .first()

def get_module_responses(
    db: Session,
    deliberation_id: int,
    module_id: str
) -> List[Any]:
    """Get all responses for a specific module in a deliberation"""
    responses = get_responses(db, deliberation_id)
    
    # Extract the module-specific data from each response
    module_responses = []
    for response in responses:
        if response.response_metadata and module_id in response.response_metadata:
            value = response.response_metadata[module_id]
            
            # If value is a dict with a 'value' property, extract that
            if isinstance(value, dict) and 'value' in value:
                module_responses.append(value['value'])
            # Otherwise add the value directly
            else:
                module_responses.append(value)
    
    return module_responses 