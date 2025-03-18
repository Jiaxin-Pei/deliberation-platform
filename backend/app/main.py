from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from typing import Dict, Any
from .api.api import api_router
from .core.config import settings
import os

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

# Error handling
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors()}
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