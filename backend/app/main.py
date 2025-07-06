from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError
from typing import Dict, Any
from .api.api import api_router
from .core.config import settings
import os
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="API for the Deliberation.io platform",
    version="1.0.0",
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

# Get CORS origins from environment or use default
cors_origins = os.getenv("CORS_ORIGINS", "*")
if cors_origins != "*":
    allowed_origins = cors_origins.split(",")
else:
    allowed_origins = ["*"]

# Set all CORS enabled origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def serialize_error_details(errors):
    """Convert error details to JSON-serializable format."""
    def serialize_value(value):
        """Recursively serialize any value to make it JSON-safe."""
        if isinstance(value, (str, int, float, bool, type(None))):
            return value
        elif isinstance(value, Exception):
            return str(value)
        elif isinstance(value, dict):
            return {k: serialize_value(v) for k, v in value.items()}
        elif isinstance(value, (list, tuple)):
            return [serialize_value(item) for item in value]
        else:
            return str(value)
    
    serialized_errors = []
    for error in errors:
        serialized_errors.append(serialize_value(error))
    return serialized_errors

# Error handling
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Handle validation errors with proper JSON serialization."""
    logger.error(f"Validation error: {exc}")
    try:
        error_details = serialize_error_details(exc.errors())
    except Exception as e:
        logger.error(f"Failed to serialize error details: {e}")
        error_details = [{"error": "Validation failed", "details": str(exc)}]
    
    return JSONResponse(
        status_code=422,
        content={"detail": error_details}
    )

@app.exception_handler(ValidationError)
async def pydantic_validation_exception_handler(request: Request, exc: ValidationError):
    """Handle Pydantic validation errors."""
    logger.error(f"Pydantic validation error: {exc}")
    try:
        error_details = serialize_error_details(exc.errors())
    except Exception as e:
        logger.error(f"Failed to serialize error details: {e}")
        error_details = [{"error": "Validation failed", "details": str(exc)}]
    
    return JSONResponse(
        status_code=422,
        content={"detail": error_details}
    )

@app.exception_handler(ValueError)
async def value_error_exception_handler(request: Request, exc: ValueError):
    """Handle ValueError exceptions."""
    logger.error(f"Value error: {exc}")
    return JSONResponse(
        status_code=400,
        content={"detail": str(exc)}
    )

@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    """Handle general exceptions."""
    logger.error(f"Unexpected error: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"}
    )

@app.get("/")
async def root() -> Dict[str, Any]:
    return {
        "message": "Welcome to Deliberation.io API",
        "version": "1.0.0",
        "status": "operational"
    }

# Import and include routers
# from app.api import auth, deliberations, participants
# app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
# app.include_router(deliberations.router, prefix="/api/deliberations", tags=["deliberations"])
# app.include_router(participants.router, prefix="/api/participants", tags=["participants"])

app.include_router(api_router, prefix=settings.API_V1_STR) 