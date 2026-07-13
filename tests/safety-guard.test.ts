import { describe, it, expect, beforeEach, vi } from "vitest";
import { SafetyGuard, type EmergencyStoppable } from "../src/reflex/safety-guard.js";

describe("SafetyGuard", () => {
  let guard: SafetyGuard;

  beforeEach(() => {
    guard = new SafetyGuard(50, 60000);
  });

  describe("constructor defaults", () => {
    it("uses provided maxSteps and watchdogTimeoutMs", () => {
      const g = new SafetyGuard(100, 30000);
      expect(g.maxSteps).toBe(100);
      expect(g.watchdogTimeoutMs).toBe(30000);
    });

    it("uses sensible defaults when no args given", () => {
      const g = new SafetyGuard();
      expect(g.maxSteps).toBe(50);
      expect(g.watchdogTimeoutMs).toBe(60000);
    });
  });

  describe("shouldStop", () => {
    it("returns true when health is below 6", () => {
      expect(guard.shouldStop(5, 20)).toBe(true);
    });

    it("returns true when food is below 2", () => {
      expect(guard.shouldStop(20, 1)).toBe(true);
    });

    it("returns false when health and food are at safe levels", () => {
      expect(guard.shouldStop(20, 20)).toBe(false);
    });

    it("returns false exactly at the threshold (health=6)", () => {
      expect(guard.shouldStop(6, 20)).toBe(false);
    });

    it("returns false exactly at the threshold (food=2)", () => {
      expect(guard.shouldStop(20, 2)).toBe(false);
    });

    it("returns true when both health and food are critical", () => {
      expect(guard.shouldStop(0, 0)).toBe(true);
    });
  });

  describe("shouldContinue", () => {
    it("returns true initially", () => {
      expect(guard.shouldContinue()).toBe(true);
    });

    it("returns false after emergency stop", () => {
      const mockBody: EmergencyStoppable = {
        clearControlStates: vi.fn(),
        pathfinder: { setGoal: vi.fn() },
      };
      guard.triggerEmergency(mockBody, "low health");
      expect(guard.shouldContinue()).toBe(false);
    });

    it("returns false when step count reaches maxSteps", () => {
      for (let i = 0; i < 50; i++) guard.incrementSteps();
      expect(guard.shouldContinue()).toBe(false);
    });

    it("returns true when step count is just under maxSteps", () => {
      for (let i = 0; i < 49; i++) guard.incrementSteps();
      expect(guard.shouldContinue()).toBe(true);
    });
  });

  describe("incrementSteps and resetSteps", () => {
    it("increments step count", () => {
      expect(guard.stepCount).toBe(0);
      guard.incrementSteps();
      guard.incrementSteps();
      expect(guard.stepCount).toBe(2);
    });

    it("resetSteps zeroes the counter", () => {
      guard.incrementSteps();
      guard.incrementSteps();
      guard.resetSteps();
      expect(guard.stepCount).toBe(0);
    });
  });

  describe("triggerEmergency", () => {
    it("sets emergency state and stores reason", () => {
      const mockBody: EmergencyStoppable = {
        clearControlStates: vi.fn(),
        pathfinder: { setGoal: vi.fn() },
      };
      guard.triggerEmergency(mockBody, "Creeper nearby");
      expect(guard.isEmergency).toBe(true);
      expect(guard.emergencyReasonText).toBe("Creeper nearby");
    });

    it("calls clearControlStates on the body", () => {
      const clearControlStates = vi.fn();
      const setGoal = vi.fn();
      const mockBody: EmergencyStoppable = {
        clearControlStates,
        pathfinder: { setGoal },
      };
      guard.triggerEmergency(mockBody, "test");
      expect(clearControlStates).toHaveBeenCalledTimes(1);
    });

    it("calls pathfinder.setGoal(null) to stop navigation", () => {
      const setGoal = vi.fn();
      const mockBody: EmergencyStoppable = {
        clearControlStates: vi.fn(),
        pathfinder: { setGoal },
      };
      guard.triggerEmergency(mockBody, "test");
      expect(setGoal).toHaveBeenCalledWith(null);
    });

    it("is idempotent — second trigger does not override first reason", () => {
      const mockBody: EmergencyStoppable = {
        clearControlStates: vi.fn(),
        pathfinder: { setGoal: vi.fn() },
      };
      guard.triggerEmergency(mockBody, "first reason");
      guard.triggerEmergency(mockBody, "second reason");
      expect(guard.emergencyReasonText).toBe("first reason");
    });

    it("logs to stderr", () => {
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});
      const mockBody: EmergencyStoppable = {
        clearControlStates: vi.fn(),
        pathfinder: { setGoal: vi.fn() },
      };
      guard.triggerEmergency(mockBody, "test emergency");
      expect(spy).toHaveBeenCalledWith(expect.stringContaining("Emergency stop"));
      spy.mockRestore();
    });

    it("works without pathfinder (defensive)", () => {
      const mockBody: EmergencyStoppable = {
        clearControlStates: vi.fn(),
      };
      expect(() => guard.triggerEmergency(mockBody, "no pathfinder")).not.toThrow();
      expect(guard.isEmergency).toBe(true);
    });
  });

  describe("clearEmergency", () => {
    it("clears emergency state", () => {
      const mockBody: EmergencyStoppable = {
        clearControlStates: vi.fn(),
        pathfinder: { setGoal: vi.fn() },
      };
      guard.triggerEmergency(mockBody, "test");
      guard.clearEmergency();
      expect(guard.isEmergency).toBe(false);
      expect(guard.emergencyReasonText).toBe("");
    });
  });

  describe("resetWatchdog", () => {
    it("does not throw when no timer is active", () => {
      expect(() => guard.resetWatchdog()).not.toThrow();
    });
  });

  describe("reset (full reset)", () => {
    it("resets all state", () => {
      const mockBody: EmergencyStoppable = {
        clearControlStates: vi.fn(),
        pathfinder: { setGoal: vi.fn() },
      };
      guard.triggerEmergency(mockBody, "test");
      guard.incrementSteps();
      guard.incrementSteps();

      guard.reset();

      expect(guard.isEmergency).toBe(false);
      expect(guard.stepCount).toBe(0);
      expect(guard.emergencyReasonText).toBe("");
    });
  });
});
