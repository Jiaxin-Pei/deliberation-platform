from typing import Generator, Optional
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session
from .config import settings
from ..db.session import SessionLocal
from ..crud import user as user_crud
from ..schemas.user import TokenPayload
from ..models.user import User
import uuid

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login", auto_error=False)

def get_db() -> Generator:
    try:
        db = SessionLocal()
        yield db
    finally:
        db.close()

def get_current_user(
    db: Session = Depends(get_db),
    token: str = Depends(oauth2_scheme)
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        raise credentials_exception
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        token_data = TokenPayload(**payload)
    except JWTError:
        raise credentials_exception
    user = user_crud.get_user(db, id=token_data.sub)
    if not user:
        raise credentials_exception
    return user

def get_optional_user(
    db: Session = Depends(get_db),
    token: Optional[str] = Depends(oauth2_scheme)
) -> Optional[User]:
    """Similar to get_current_user but returns None instead of raising an exception if no valid token is provided."""
    if not token:
        return None
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        token_data = TokenPayload(**payload)
        user = user_crud.get_user(db, id=token_data.sub)
        return user
    except JWTError:
        return None

def get_session_id(request: Request) -> str:
    """Get or create a session ID for anonymous users."""
    # First try to get from X-Session-ID header (sent by frontend)
    session_id = request.headers.get("X-Session-ID")
    if not session_id:
        # Fallback to cookies
        session_id = request.cookies.get("session_id")
    if not session_id:
        # Generate new UUID as fallback
        session_id = str(uuid.uuid4())
    return session_id 