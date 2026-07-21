"""
WebSocket server for real-time dashboard streaming.

Streams the following event types to connected dashboard clients:
  - state:       Full agent state (position, health, food, inventory, etc.)
  - chat:        A chat message (from agent or player)
  - goal:        A goal execution event (started, succeeded, failed)
  - skills:      The agent's current skill registry (broadcast on change)
  - score:       Score and achievement updates
  - log:         A log line (for the live log panel)

The server is mounted at /ws and accepts any number of connections.
Each connection receives the full current state on connect, then a
stream of events as they happen.
"""
import asyncio
import json
import logging
from datetime import datetime
from typing import Any, Optional
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.services.planner import planner

logger = logging.getLogger("onyxz.websocket")

router = APIRouter()


class ConnectionManager:
    """Manages active WebSocket connections and broadcasts events."""

    def __init__(self) -> None:
        self.active: list[WebSocket] = []
        self._lock = asyncio.Lock()

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        async with self._lock:
            self.active.append(ws)
        logger.info(f"Dashboard client connected (total: {len(self.active)})")

    async def disconnect(self, ws: WebSocket) -> None:
        async with self._lock:
            if ws in self.active:
                self.active.remove(ws)
        logger.info(f"Dashboard client disconnected (total: {len(self.active)})")

    async def broadcast(self, event: dict[str, Any]) -> None:
        """Send an event to all connected dashboards."""
        if not self.active:
            return
        message = json.dumps(event, default=str)
        # Snapshot to avoid mutation during iteration
        async with self._lock:
            connections = list(self.active)
        dead: list[WebSocket] = []
        for ws in connections:
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        # Clean up dead connections
        if dead:
            async with self._lock:
                for ws in dead:
                    if ws in self.active:
                        self.active.remove(ws)

    async def send_state_snapshot(self, ws: WebSocket) -> None:
        """Send the current full state to a single client (on connect)."""
        try:
            status = planner.get_status_summary()
            snapshot = {
                "type": "snapshot",
                "timestamp": datetime.utcnow().isoformat() + "Z",
                "data": status,
            }
            await ws.send_text(json.dumps(snapshot, default=str))
        except Exception as e:
            logger.error(f"Failed to send snapshot: {e}")


# Singleton
manager = ConnectionManager()


async def broadcast_state() -> None:
    """Broadcast the current agent state (called by the planner after each cycle)."""
    status = planner.get_status_summary()
    await manager.broadcast({
        "type": "state",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "data": status,
    })


async def broadcast_chat(username: str, message: str) -> None:
    """Broadcast a chat message."""
    await manager.broadcast({
        "type": "chat",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "data": {
            "username": username,
            "message": message,
        },
    })


async def broadcast_goal_event(
    event: str,
    goal: Optional[dict] = None,
    result: Optional[dict] = None,
) -> None:
    """Broadcast a goal lifecycle event.

    event: "started" | "succeeded" | "failed"
    """
    await manager.broadcast({
        "type": "goal",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "data": {
            "event": event,
            "goal": goal,
            "result": result,
        },
    })


async def broadcast_skills(skills: list[dict]) -> None:
    """Broadcast the full skill registry (called when skills change)."""
    await manager.broadcast({
        "type": "skills",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "data": {"skills": skills},
    })


async def broadcast_log(level: str, message: str, module: str = "") -> None:
    """Broadcast a log line."""
    await manager.broadcast({
        "type": "log",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "data": {
            "level": level,
            "module": module,
            "message": message,
        },
    })


@router.websocket("/ws")
async def websocket_endpoint(ws: WebSocket) -> None:
    """Main WebSocket endpoint for dashboard clients.
    
    SECURITY FIX: Added basic token-based authentication.
    Clients must connect with ?token=<expected_token> query parameter.
    The token should match the WS_AUTH_TOKEN environment variable.
    If WS_AUTH_TOKEN is not set, connections are allowed (dev mode).
    """
    import os
    
    # Check authentication token if configured
    expected_token = os.environ.get("WS_AUTH_TOKEN")
    if expected_token:
        query_token = ws.query_params.get("token")
        if not query_token or query_token != expected_token:
            logger.warning("WebSocket connection rejected: invalid or missing token")
            await ws.close(code=4003, reason="Authentication required")
            return
    
    await manager.connect(ws)
    await manager.send_state_snapshot(ws)
    try:
        while True:
            # Keep the connection alive; we don't expect incoming messages
            # but we read them to detect disconnects.
            data = await ws.receive_text()
            # Optionally handle commands from the dashboard (start/stop/etc.)
            try:
                msg = json.loads(data)
                cmd = msg.get("command")
                if cmd == "start":
                    await planner.start()
                    await manager.broadcast({
                        "type": "command_ack",
                        "data": {"command": "start", "status": "ok"},
                    })
                elif cmd == "stop":
                    await planner.stop()
                    await manager.broadcast({
                        "type": "command_ack",
                        "data": {"command": "stop", "status": "ok"},
                    })
                elif cmd == "ping":
                    await ws.send_text(json.dumps({"type": "pong"}))
            except json.JSONDecodeError:
                pass
    except WebSocketDisconnect:
        await manager.disconnect(ws)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        await manager.disconnect(ws)
