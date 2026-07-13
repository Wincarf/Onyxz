"""Tests for the FastAPI routes (root, /agent/step, /agent/start, /agent/stop, /agent/status)."""
import sys
import os
from unittest.mock import AsyncMock, patch, MagicMock

# Ensure the app folder is in the python path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
from fastapi.testclient import TestClient

from app.schemas.game_state import Observation, Position, ItemStack
from app.schemas.agent import GoalResult


@pytest.fixture
def fake_observation():
    return Observation(
        timestamp=123456789.0,
        health=18.0,
        food=16.0,
        saturation=10.0,
        position=Position(x=10.0, y=64.0, z=20.0),
        biome="plains",
        time_of_day="day",
        is_in_danger=False,
        equipped_item="minecraft:wooden_axe",
        inventory_summary=[
            ItemStack(name="minecraft:oak_log", count=2),
            ItemStack(name="minecraft:dirt", count=5),
        ],
        nearby_blocks=[],
        nearby_entities=[],
        recent_events=["Spawned in world"],
    )


@pytest.fixture
def fake_goal_result():
    return GoalResult(
        goal_id="goal_123",
        success=True,
        message="Task completed successfully",
        steps_taken=5,
        elapsed_ms=1200.0,
    )


@pytest.fixture
def client():
    """FastAPI TestClient with mocked lifespan (no MCP subprocess)."""
    # Patch the lifespan so it doesn't try to spawn the TS bridge
    with patch("app.main.mcp_client") as mock_mcp, \
         patch("app.services.planner.mcp_client"), \
         patch("app.api.routes.planner") as mock_planner:
        mock_mcp.start = AsyncMock()
        mock_mcp.stop = AsyncMock()
        mock_planner.start = AsyncMock()
        mock_planner.stop = AsyncMock()
        mock_planner.is_active = False
        mock_planner.get_status_summary = MagicMock(return_value={
            "is_active": False,
            "current_goal": None,
            "last_thought": "No planning cycle has run yet.",
            "last_result": None,
            "last_state": None,
            "score": 0,
            "achievements": [],
        })
        from app.main import app
        with TestClient(app) as c:
            yield c


class TestRootEndpoint:
    def test_returns_online_status(self, client):
        response = client.get("/")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "online"
        assert "service" in data

    def test_reports_mock_mode(self, client):
        response = client.get("/")
        data = response.json()
        assert "mock_mode" in data


class TestStatusEndpoint:
    def test_returns_planner_status(self, client):
        response = client.get("/agent/status")
        assert response.status_code == 200
        data = response.json()
        assert "is_active" in data
        assert "score" in data
        assert "achievements" in data


class TestStartStopEndpoints:
    def test_start_endpoint(self, client):
        response = client.post("/agent/start")
        assert response.status_code == 200
        assert response.json()["status"] == "started"

    def test_stop_endpoint(self, client):
        response = client.post("/agent/stop")
        assert response.status_code == 200
        assert response.json()["status"] == "stopped"


class TestStepEndpoint:
    @patch("app.services.planner.mcp_client")
    @patch("app.services.planner.llm_client")
    def test_step_executes_observe_plan_act(
        self, mock_llm, mock_mcp, client, fake_observation, fake_goal_result,
    ):
        from app.schemas.agent import Goal, PlannerResponse
        mock_mcp.get_state = AsyncMock(return_value=fake_observation)
        mock_mcp.set_goal = AsyncMock(return_value=fake_goal_result)
        mock_llm.get_next_goal = AsyncMock(return_value=PlannerResponse(
            goals=[Goal(intent="IDLE")],
            thought="Just idling for the test",
            confidence=0.5,
        ))

        response = client.post("/agent/step")
        assert response.status_code == 200
        # The planner should have fetched state at least once
        assert mock_mcp.get_state.called
