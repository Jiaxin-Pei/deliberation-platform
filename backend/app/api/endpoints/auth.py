from datetime import timedelta
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status, Form, Body
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from ...core.deps import get_db, get_current_user
from ...core.security import create_access_token, get_password_hash, verify_password
from ...crud import user as user_crud
from ...schemas.user import User, UserCreate, Token, UserLogin

router = APIRouter()

@router.post("/signup", response_model=User)
def create_user(
    *,
    db: Session = Depends(get_db),
    user_in: UserCreate,
) -> Any:
    """
    Create new user.
    """
    user = user_crud.get_user_by_email(db, email=user_in.email)
    if user:
        raise HTTPException(
            status_code=400,
            detail="A user with this email already exists.",
        )
    
    # Hash the password
    user_in.password = get_password_hash(user_in.password)
    user = user_crud.create_user(db, user=user_in)
    return user

@router.post("/login", response_model=Token)
def login_access_token(
    db: Session = Depends(get_db),
    form_data: OAuth2PasswordRequestForm = Depends(),
) -> Any:
    """
    OAuth2 compatible token login, get an access token for future requests.
    Expected format: application/x-www-form-urlencoded
    Fields:
    - username: email address
    - password: user password
    """
    try:
        user = user_crud.get_user_by_email(db, email=form_data.username)
        if not user:
            raise HTTPException(
                status_code=400,
                detail="Incorrect email or password",
            )
        if not verify_password(form_data.password, user.hashed_password):
            raise HTTPException(
                status_code=400,
                detail="Incorrect email or password",
            )
        
        access_token_expires = timedelta(minutes=1440)  # Token expires in 24 hours
        return {
            "access_token": create_access_token(
                subject=str(user.id), expires_delta=access_token_expires
            ),
            "token_type": "bearer",
        }
    except Exception as e:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid request format. Please send data as form-urlencoded with 'username' and 'password' fields. Error: {str(e)}",
        )

@router.post("/login/json", response_model=Token)
def login_json(
    user_login: UserLogin = Body(...),
    db: Session = Depends(get_db),
) -> Any:
    """
    JSON login endpoint, get an access token for future requests.
    Expected format: application/json
    {
        "email": "user@example.com",
        "password": "userpassword"
    }
    """
    try:
        user = user_crud.get_user_by_email(db, email=user_login.email)
        if not user:
            raise HTTPException(
                status_code=400,
                detail="Incorrect email or password",
            )
        if not verify_password(user_login.password, user.hashed_password):
            raise HTTPException(
                status_code=400,
                detail="Incorrect email or password",
            )
        
        access_token_expires = timedelta(minutes=1440)  # Token expires in 24 hours
        return {
            "access_token": create_access_token(
                subject=str(user.id), expires_delta=access_token_expires
            ),
            "token_type": "bearer",
        }
    except Exception as e:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid request format. Please send data as JSON with 'email' and 'password' fields. Error: {str(e)}",
        )

@router.get("/validate", response_model=User)
def validate_token(
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Validate the current JWT token and return the current user.
    """
    return current_user 