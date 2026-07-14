"""Tests for the Pydantic schemas (agent.py and game_state.py)."""
import pytest
from pydantic import ValidationError

from app.schemas.agent import (
    Goal,
    PlannerResponse,
    GoalResult,
    INTENT_LIST,
    INTENT_DESCRIPTIONS,
)
from app.schemas.game_state import (
    Observation,
    Position,
    ItemStack,
    NearbyBlock,
    NearbyEntity,
)


class TestIntentTaxonomy:
    """Tests for the v0.2 expanded UMAS intent taxonomy."""

    def test_has_16_intents(self):
        """v0.1 had 13, v0.2 adds 3 (BUILD_TASK, FISH_TASK, ENCHANT_TASK)."""
        assert len(INTENT_LIST) == 16

    def test_includes_original_13(self):
        original = {
            "GOTO", "MINE_TASK", "CRAFT_TASK", "PLACE_TASK",
            "FOLLOW_PLAYER", "SURVIVE", "EQUIP_TASK", "SMELT_TASK",
            "DROP_TASK", "ATTACK_TASK", "DEPOSIT_TASK", "WITHDRAW_TASK", "IDLE",
        }
        assert original.issubset(set(INTENT_LIST))

    def test_includes_new_v02_intents(self):
        assert "BUILD_TASK" in INTENT_LIST
        assert "FISH_TASK" in INTENT_LIST
        assert "ENCHANT_TASK" in INTENT_LIST

    def test_every_intent_has_description(self):
        for intent in INTENT_LIST:
            assert intent in INTENT_DESCRIPTIONS
            assert len(INTENT_DESCRIPTIONS[intent]) > 10

    def test_build_task_description_mentions_structure(self):
        assert any(w in INTENT_DESCRIPTIONS["BUILD_TASK"].lower()
                   for w in ["build", "structure", "construct"])

    def test_fish_task_description_mentions_fishing(self):
        assert any(w in INTENT_DESCRIPTIONS["FISH_TASK"].lower()
                   for w in ["fish", "rod", "water"])

    def test_enchant_task_description_mentions_enchant(self):
        assert "enchant" in INTENT_DESCRIPTIONS["ENCHANT_TASK"].lower()


class TestGoal:
    def test_minimal_goal_with_just_intent(self):
        goal = Goal(intent="GOTO")
        assert goal.intent == "GOTO"
        assert goal.priority == "normal"
        assert goal.reason == ""

    def test_complete_goal(self):
        goal = Goal(
            intent="MINE_TASK",
            target="minecraft:oak_log",
            count=8,
            position=Position(x=100, y=64, z=-200),
            priority="high",
            reason="Need wood for crafting planks",
            chat="Time to get some wood!",
        )
        assert goal.target == "minecraft:oak_log"
        assert goal.count == 8
        assert goal.position.x == 100

    def test_rejects_invalid_intent(self):
        with pytest.raises(ValidationError):
            Goal(intent="INVALID_INTENT")

    def test_rejects_count_below_1(self):
        with pytest.raises(ValidationError):
            Goal(intent="MINE_TASK", count=0)

    def test_rejects_count_above_10000(self):
        with pytest.raises(ValidationError):
            Goal(intent="MINE_TASK", count=10001)

    def test_rejects_reason_too_long(self):
        with pytest.raises(ValidationError):
            Goal(intent="IDLE", reason="x" * 301)

    def test_accepts_build_task(self):
        goal = Goal(intent="BUILD_TASK", target="house_small")
        assert goal.intent == "BUILD_TASK"

    def test_accepts_fish_task(self):
        goal = Goal(intent="FISH_TASK", count=5)
        assert goal.intent == "FISH_TASK"

    def test_accepts_enchant_task(self):
        goal = Goal(intent="ENCHANT_TASK", target="minecraft:diamond_sword")
        assert goal.intent == "ENCHANT_TASK"

    def test_default_priority_is_normal(self):
        goal = Goal(intent="IDLE")
        assert goal.priority == "normal"


class TestPlannerResponse:
    def test_valid_response(self):
        response = PlannerResponse(
            goals=[Goal(intent="GOTO")],
            thought="I should explore the area",
            confidence=0.8,
        )
        assert response.confidence == 0.8
        assert len(response.goals) == 1

    def test_default_confidence(self):
        response = PlannerResponse(
            goals=[Goal(intent="IDLE")],
            thought="Nothing to do",
        )
        assert response.confidence == 0.5

    def test_rejects_confidence_above_1(self):
        with pytest.raises(ValidationError):
            PlannerResponse(
                goals=[Goal(intent="IDLE")],
                thought="test",
                confidence=1.5,
            )

    def test_rejects_thought_too_long(self):
        with pytest.raises(ValidationError):
            PlannerResponse(
                goals=[Goal(intent="IDLE")],
                thought="x" * 501,
            )

    def test_accepts_multiple_goals(self):
        response = PlannerResponse(
            goals=[
                Goal(intent="MINE_TASK", target="minecraft:oak_log"),
                Goal(intent="CRAFT_TASK", target="minecraft:oak_planks"),
                Goal(intent="CRAFT_TASK", target="minecraft:stick"),
            ],
            thought="Crafting chain",
        )
        assert len(response.goals) == 3


class TestGoalResult:
    def test_successful_result(self):
        result = GoalResult(
            goal_id="goal_123",
            success=True,
            message="Mined 4 oak logs",
            steps_taken=12,
            elapsed_ms=4500.0,
        )
        assert result.success is True

    def test_failed_result(self):
        result = GoalResult(
            goal_id="goal_456",
            success=False,
            message="Could not find oak_log nearby",
            steps_taken=3,
            elapsed_ms=1200.0,
        )
        assert result.success is False


class TestPosition:
    def test_valid_position(self):
        pos = Position(x=1.5, y=64, z=-100.25)
        assert pos.x == 1.5

    def test_zero_coordinates(self):
        pos = Position(x=0, y=0, z=0)
        assert pos.x == 0

    def test_negative_coordinates(self):
        pos = Position(x=-64, y=-32, z=-100)
        assert pos.z == -100


class TestItemStack:
    def test_valid_stack(self):
        item = ItemStack(name="oak_log", count=32)
        assert item.count == 32

    def test_rejects_count_zero(self):
        with pytest.raises(ValidationError):
            ItemStack(name="x", count=0)


class TestNearbyBlock:
    def test_valid_block(self):
        block = NearbyBlock(
            name="oak_log",
            count=5,
            closest_distance=3.2,
            direction="north",
        )
        assert block.direction == "north"


class TestNearbyEntity:
    def test_hostile_mob(self):
        entity = NearbyEntity(
            name="zombie",
            type="mob",
            position=Position(x=5, y=64, z=3),
            distance=5.83,
            is_hostile=True,
        )
        assert entity.is_hostile is True


class TestObservation:
    def _make_valid_obs(self) -> dict:
        return {
            "timestamp": 1700000000.0,
            "health": 20.0,
            "food": 20.0,
            "saturation": 5.0,
            "position": {"x": 0, "y": 64, "z": 0},
            "biome": "plains",
            "time_of_day": "day",
            "is_in_danger": False,
            "equipped_item": "empty",
            "inventory_summary": [],
            "nearby_blocks": [],
            "nearby_entities": [],
            "recent_events": [],
        }

    def test_minimal_valid(self):
        obs = Observation(**self._make_valid_obs())
        assert obs.health == 20.0

    def test_rejects_invalid_time_of_day(self):
        data = self._make_valid_obs()
        data["time_of_day"] = "morning"
        with pytest.raises(ValidationError):
            Observation(**data)

    def test_rejects_health_above_1000(self):
        data = self._make_valid_obs()
        data["health"] = 1001
        with pytest.raises(ValidationError):
            Observation(**data)
