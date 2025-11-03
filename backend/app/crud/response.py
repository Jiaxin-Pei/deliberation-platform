from typing import List, Optional, Any
from sqlalchemy.orm import Session
from sqlalchemy import desc
from datetime import datetime
from ..models.response import Response
from ..schemas.response import ResponseCreate, ResponseUpdate

def get_response(db: Session, response_id: int) -> Optional[Response]:
    return db.query(Response).filter(Response.id == response_id).first()

def get_responses(
    db: Session,
    deliberation_id: int,
    skip: int = 0,
    limit: int = 100,
    include_flagged: bool = True
) -> List[Response]:
    query = db.query(Response).filter(Response.deliberation_id == deliberation_id)
    
    # Filter out flagged responses unless explicitly requested
    if not include_flagged:
        query = query.filter(Response.is_flagged == False)
    
    return query.order_by(desc(Response.created_at)).offset(skip).limit(limit).all()

def get_all_responses(
    db: Session,
    deliberation_id: int,
    include_flagged: bool = True
) -> List[Response]:
    """Get all responses for a deliberation without pagination (for export)."""
    query = db.query(Response).filter(Response.deliberation_id == deliberation_id)
    
    # Filter out flagged responses unless explicitly requested
    if not include_flagged:
        query = query.filter(Response.is_flagged == False)
    
    return query.order_by(desc(Response.created_at)).all()

def get_response_count(
    db: Session,
    deliberation_id: int,
    include_flagged: bool = True
) -> int:
    """Get the total count of responses for a deliberation."""
    from sqlalchemy import func
    
    query = db.query(func.count(Response.id)).filter(Response.deliberation_id == deliberation_id)
    
    # Filter out flagged responses unless explicitly requested
    if not include_flagged:
        query = query.filter(Response.is_flagged == False)
    
    return query.scalar() or 0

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

# Moderation functions
def flag_response(
    db: Session,
    response_id: int,
    user_id: int,
    reason: Optional[str] = None
) -> Optional[Response]:
    """Flag a response as harmful"""
    db_response = get_response(db, response_id)
    if not db_response:
        return None
    
    db_response.is_flagged = True
    db_response.flagged_by = user_id
    db_response.flagged_at = datetime.utcnow()
    db_response.flag_reason = reason
    
    db.commit()
    db.refresh(db_response)
    return db_response

def unflag_response(
    db: Session,
    response_id: int
) -> Optional[Response]:
    """Remove flag from a response"""
    db_response = get_response(db, response_id)
    if not db_response:
        return None
    
    db_response.is_flagged = False
    db_response.flagged_by = None
    db_response.flagged_at = None
    db_response.flag_reason = None
    
    db.commit()
    db.refresh(db_response)
    return db_response

def get_flagged_responses(
    db: Session,
    deliberation_id: int,
    skip: int = 0,
    limit: int = 100
) -> List[Response]:
    """Get all flagged responses for a deliberation"""
    return db.query(Response)\
        .filter(
            Response.deliberation_id == deliberation_id,
            Response.is_flagged == True
        )\
        .order_by(desc(Response.flagged_at))\
        .offset(skip)\
        .limit(limit)\
        .all()

def get_deliberation_stats(db: Session, deliberation_id: int) -> dict:
    from sqlalchemy import func, Date
    from datetime import datetime, timedelta
    
    # Get the total count of responses (not limited to 100)
    total_responses = get_response_count(db, deliberation_id, include_flagged=False)
    
    # Get vote counts directly from database instead of fetching limited responses
    vote_counts_query = db.query(
        Response.vote,
        func.count(Response.id).label('count')
    ).filter(
        Response.deliberation_id == deliberation_id,
        Response.is_flagged == False
    ).group_by(Response.vote).all()
    
    vote_counts = {vote: count for vote, count in vote_counts_query}
    
    # Calculate percentages
    vote_percentages = {}
    for vote, count in vote_counts.items():
        vote_percentages[vote] = (count / total_responses) * 100 if total_responses > 0 else 0
    
    # Generate real response timeline data
    response_timeline = []
    
    if total_responses > 0:
        # Get response count by date
        
        # Query to get response counts grouped by date
        timeline_query = db.query(
            func.date(Response.created_at).label('date'),
            func.count(Response.id).label('count')
        ).filter(
            Response.deliberation_id == deliberation_id,
            Response.is_flagged == False  # Exclude flagged responses
        ).group_by(
            func.date(Response.created_at)
        ).order_by(
            func.date(Response.created_at)
        ).all()
        
        # Convert to the expected format
        for date, count in timeline_query:
            response_timeline.append({
                'date': date.strftime('%Y-%m-%d'),
                'count': count
            })
    
    # If no responses yet, return empty timeline
    if not response_timeline:
        response_timeline = []
    
    return {
        "total_responses": total_responses,
        "vote_counts": vote_counts,
        "vote_percentages": vote_percentages,
        "response_timeline": response_timeline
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
    module_id: str,
    include_flagged: bool = False
) -> List[Any]:
    """Get all responses for a specific module in a deliberation"""
    from . import deliberation as deliberation_crud
    
    responses = get_all_responses(db, deliberation_id, include_flagged=include_flagged)
    
    # Get the deliberation to check module type
    deliberation = deliberation_crud.get_deliberation(db, deliberation_id)
    module_type = 'unknown'
    
    if deliberation and deliberation.config and 'modules' in deliberation.config:
        for module in deliberation.config['modules']:
            if module.get('id') == module_id:
                module_type = module.get('type', 'unknown')
                break
    
    # Extract the module-specific data from each response
    module_responses = []
    for response in responses:
        if response.response_metadata and module_id in response.response_metadata:
            value = response.response_metadata[module_id]
            
            # For comment voting and AI chatbot modules, return the full object
            # These modules store their data directly without a 'value' wrapper
            if module_type in ['comment_voting', 'ai_chatbot']:
                module_responses.append(value)
            # If value is a dict with a 'value' property, extract that
            elif isinstance(value, dict) and 'value' in value:
                module_responses.append(value['value'])
            # Otherwise add the value directly
            else:
                module_responses.append(value)
    
    return module_responses

def calculate_comment_vote_statistics(
    db: Session,
    deliberation_id: int,
    comment_voting_module_id: str,
    include_flagged: bool = False
) -> dict:
    """Calculate vote statistics for comments using comment text as key"""
    from . import deliberation as deliberation_crud
    
    # Get all responses for the comment voting module
    responses = get_responses(db, deliberation_id, include_flagged=include_flagged)
    
    # Get the deliberation to get module configuration
    deliberation = deliberation_crud.get_deliberation(db, deliberation_id)
    module_config = None
    
    if deliberation and deliberation.config and 'modules' in deliberation.config:
        for module in deliberation.config['modules']:
            if module.get('id') == comment_voting_module_id:
                module_config = module
                break
    
    if not module_config or module_config.get('type') != 'comment_voting':
        return {}
    
    # Dictionary to store vote statistics by comment text
    comment_stats = {}
    
    # Process each response to extract votes
    for response in responses:
        if response.response_metadata and comment_voting_module_id in response.response_metadata:
            vote_data = response.response_metadata[comment_voting_module_id]
            
            if isinstance(vote_data, dict):
                # Process each vote in the response
                for comment_id, vote_info in vote_data.items():
                    # Skip metadata keys
                    if comment_id.startswith('_'):
                        continue
                    
                    if isinstance(vote_info, dict) and 'commentText' in vote_info and 'type' in vote_info:
                        comment_text = vote_info['commentText']
                        vote_type = vote_info['type']
                        
                        # Initialize stats for this comment text if not exists
                        if comment_text not in comment_stats:
                            comment_stats[comment_text] = {
                                'approve': 0,
                                'disapprove': 0,
                                'pass': 0,
                                'total': 0,
                                'approval_rate': 0.0,
                                'score': 0
                            }
                        
                        # Increment the appropriate vote count
                        if vote_type in ['approve', 'disapprove', 'pass']:
                            comment_stats[comment_text][vote_type] += 1
                            comment_stats[comment_text]['total'] += 1
    
    # Calculate derived statistics
    for comment_text, stats in comment_stats.items():
        total_votes = stats['total']
        approve_votes = stats['approve']
        disapprove_votes = stats['disapprove']
        
        # Calculate approval rate (approve / total votes)
        if total_votes > 0:
            stats['approval_rate'] = approve_votes / total_votes
        else:
            stats['approval_rate'] = 0.0
        
        # Calculate score (approve - disapprove)
        stats['score'] = approve_votes - disapprove_votes
    
    return comment_stats