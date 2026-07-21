import logging
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.services.mcp_client import mcp_client
from app.services.planner import planner
from app.api.routes import router
from app.api.websocket import router as ws_router

# Set up logging configuration
logging.basicConfig(
    level=settings.log_level.upper(),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("onyxz.main")

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    FastAPI Lifespan Manager. Handles setup on boot and cleanup on exit.
    """
    logger.info("Initializing Onyxz Python Backend...")
    
    # 1. Start the TS MCP Server bridge subprocess on startup
    try:
        await mcp_client.start()
    except Exception as e:
        logger.error(f"Failed to start MCP client during startup sequence: {e}")
        logger.error("Backend will continue running, but tools calling Minecraft will be unavailable.")

    # 1b. Optionally kick off the autonomous Observe-Plan-Act loop right away.
    # This is what makes the Docker container self-driving: no manual
    # POST /agent/start needed. Controlled by AUTO_START_PLANNER in .env.
    if settings.auto_start_planner:
        try:
            logger.info("AUTO_START_PLANNER is enabled — starting planner loop...")
            await planner.start()
        except Exception as e:
            logger.error(f"Failed to auto-start planner loop: {e}")

    yield  # FastAPI starts accepting HTTP requests here
    
    # 2. Cleanup operations on shutdown
    logger.info("Shutdown sequence initiated. Cleaning up resources...")
    
    # Stop background planning loops first to prevent new MCP actions from starting
    await planner.stop()
    
    # Kill the TS bridge subprocess to prevent zombie node processes
    await mcp_client.stop()
    
    logger.info("Shutdown complete.")

# Initialize the FastAPI Application
app = FastAPI(
    title="Onyxz AI Minecraft Agent Backend",
    description="The Prefrontal Cortex logic loop controller for the embodied Minecraft agent.",
    version="0.1.0",
    lifespan=lifespan
)

# Configure CORS Middleware so Frontend Dashboard can talk to us
# SECURITY FIX: Restrict origins to trusted dashboard URLs only
# In production, set DASHBOARD_URL env var to your frontend domain (e.g., https://dashboard.example.com)
allowed_origins = [origin.strip() for origin in os.environ.get("DASHBOARD_URL", "").split(",") if origin.strip()]
if not allowed_origins:
    # Default to localhost for development
    allowed_origins = ["http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:3000", "http://127.0.0.1:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,  # Restricted to trusted origins only
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],  # Explicit method list
    allow_headers=["Content-Type", "Authorization"],  # Explicit header list
)

# Register our agent API routes
app.include_router(router)
# Register the WebSocket route for the dashboard
app.include_router(ws_router)

@app.get("/", tags=["General"])
async def root():
    """Root route indicating backend status."""
    return {
        "status": "online",
        "service": "Onyxz Python Backend Planner",
        "mock_mode": settings.is_mock_mode
    }
