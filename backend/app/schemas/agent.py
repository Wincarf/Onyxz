from typing import Optional, Literal, List
from pydantic import BaseModel, Field
from .game_state import Position

# High-level actions the bot is capable of executing
# v0.2: +BUILD_TASK, +FISH_TASK, +ENCHANT_TASK (see ADR-002)
IntentType = Literal[
    "GOTO",
    "MINE_TASK",
    "CRAFT_TASK",
    "PLACE_TASK",
    "FOLLOW_PLAYER",
    "SURVIVE",
    "EQUIP_TASK",
    "SMELT_TASK",
    "DROP_TASK",
    "ATTACK_TASK",
    "DEPOSIT_TASK",
    "WITHDRAW_TASK",
    "IDLE",
    # v0.2 additions
    "BUILD_TASK",
    "FISH_TASK",
    "ENCHANT_TASK",
]

class Goal(BaseModel):
    intent: IntentType
    target: Optional[str] = Field(default=None, description="Block type (minecraft:oak_log), player name, item name, recipe id, or structure type")
    count: Optional[int] = Field(default=None, ge=1, le=10000)
    position: Optional[Position] = None
    priority: Literal["low", "normal", "high", "critical"] = "normal"
    reason: str = Field(default="", max_length=300, description="Why this goal was chosen")
    chat: Optional[str] = Field(default=None, max_length=200, description="Optional chat message, friendly tone, can complain or joke")

class PlannerResponse(BaseModel):
    goals: List[Goal] = Field(..., description="List of sequential goals to execute (up to 8)")
    thought: str = Field(..., max_length=500, description="Brief reasoning about current situation and chosen goals")
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)

class GoalResult(BaseModel):
    goal_id: str
    success: bool
    message: str
    steps_taken: int
    elapsed_ms: float

# v0.2: Intent descriptions for documentation and prompt generation
INTENT_DESCRIPTIONS = {
    "GOTO": "Navigate to a specific coordinate, player, or named landmark",
    "MINE_TASK": "Mine a specific block type up to N times, then return",
    "CRAFT_TASK": "Craft an item using a known recipe",
    "PLACE_TASK": "Place a block at a specific location",
    "FOLLOW_PLAYER": "Follow a named player, keeping a safe distance",
    "SURVIVE": "Prioritize survival: eat, flee danger, find shelter",
    "EQUIP_TASK": "Equip a weapon, tool, armor, or shield from inventory",
    "SMELT_TASK": "Smelt raw ores or items in a furnace",
    "DROP_TASK": "Drop/toss a specific item from the inventory onto the ground",
    "ATTACK_TASK": "Hunt/attack a nearby monster, animal, or entity",
    "DEPOSIT_TASK": "Deposit an item from inventory into a chest at a given position",
    "WITHDRAW_TASK": "Withdraw an item from a chest at a given position into inventory",
    "IDLE": "Stop and wait; no immediate action needed",
    "BUILD_TASK": "Build a small structure (house, wall, pillar) at a target location using inventory blocks",
    "FISH_TASK": "Cast a fishing rod into water and reel in fish, treasure, or junk up to N times",
    "ENCHANT_TASK": "Enchant an item at an enchanting table using XP levels and lapis lazuli",
}

INTENT_LIST = list(IntentType.__args__)  # type: ignore[attr-defined]
