"""
FastAPI Application Entry Point.

This is where the server starts. It:
1. Creates the FastAPI app
2. Configures CORS (so React frontend can call the API)
3. Registers API routes
4. Initializes the database on startup
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import init_db
from app.routes import audit_router, history_router, visibility_router, search_router, competitive_router
from app.routes.categories import router as categories_router

import traceback
import sys
from fastapi import Request
from fastapi.responses import JSONResponse


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Run on startup and shutdown."""
    # Startup diagnostics
    print(f"\n{'='*60}")
    print(f"[STARTUP] Python executable: {sys.executable}")
    print(f"[STARTUP] Python version: {sys.version}")
    print(f"[STARTUP] sys.prefix: {sys.prefix}")
    print(f"{'='*60}")

    # Test critical imports
    try:
        import numpy
        print(f"[STARTUP] numpy: {numpy.__version__} from {numpy.__file__}")
    except Exception as e:
        print(f"[STARTUP] ❌ numpy import FAILED: {e}")

    try:
        import sklearn
        print(f"[STARTUP] sklearn: {sklearn.__version__} from {sklearn.__file__}")
    except Exception as e:
        print(f"[STARTUP] ❌ sklearn import FAILED: {e}")

    try:
        import sentence_transformers
        print(f"[STARTUP] sentence_transformers: {sentence_transformers.__version__}")
    except Exception as e:
        print(f"[STARTUP] ❌ sentence_transformers import FAILED: {e}")

    print(f"{'='*60}\n")

    # Startup: create database tables
    await init_db()
    print("[startup] Database initialized")
    print("[startup] SEO Analyzer API ready at http://localhost:8000")
    yield
    # Shutdown: cleanup if needed
    print("Shutting down...")


app = FastAPI(
    title=settings.APP_NAME,
    description="Comprehensive SEO analysis API powered by LangGraph",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow the React frontend to call our API
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes
app.include_router(audit_router)
app.include_router(history_router)
app.include_router(visibility_router)
app.include_router(search_router)
app.include_router(competitive_router)
app.include_router(categories_router)


@app.get("/")
async def root():
    """Health check endpoint."""
    return {
        "name": settings.APP_NAME,
        "version": "1.0.0",
        "status": "running",
        "python": sys.executable,
        "docs": "/docs",
    }


# ─── Global exception handler — catches ALL unhandled errors ─────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Catch any unhandled exception, log full traceback, return 500 with details."""
    tb = traceback.format_exc()
    print(f"\n{'!'*60}")
    print(f"[UNHANDLED ERROR] {request.method} {request.url}")
    print(f"  Exception: {type(exc).__name__}: {exc}")
    print(f"  Traceback:")
    print(tb)
    print(f"{'!'*60}\n")
    return JSONResponse(
        status_code=500,
        content={
            "detail": f"{type(exc).__name__}: {str(exc)}",
            "traceback": tb.split("\n")[-4:-1],  # last few lines for frontend debug
        },
    )


@app.get("/api/health")
async def health_check():
    """Detailed health check."""
    return {
        "status": "healthy",
        "pagespeed_api": bool(settings.PAGESPEED_API_KEY),
        "anthropic_api": bool(settings.ANTHROPIC_API_KEY),
    }
