import { describe, it, expect } from "vitest";
import {
  DEFAULT_HUMANIZER,
  sleep,
  reactionDelay,
  pauseHuman,
  typingDelayMs,
  chance,
  type HumanizerConfig,
} from "../src/util/humanize.js";

describe("DEFAULT_HUMANIZER", () => {
  it("has sensible defaults", () => {
    expect(DEFAULT_HUMANIZER.enabled).toBe(true);
    expect(DEFAULT_HUMANIZER.reactMinMs).toBe(180);
    expect(DEFAULT_HUMANIZER.reactMaxMs).toBe(520);
    expect(DEFAULT_HUMANIZER.typingCps).toBe(7);
  });
});

describe("sleep", () => {
  it("resolves after the specified delay", async () => {
    const start = Date.now();
    await sleep(50);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeGreaterThanOrEqual(40); // allow timer slack
  });

  it("treats negative delays as 0", async () => {
    const start = Date.now();
    await sleep(-100);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(50);
  });
});

describe("reactionDelay", () => {
  const cfg: HumanizerConfig = {
    enabled: true,
    reactMinMs: 100,
    reactMaxMs: 200,
    typingCps: 7,
  };

  it("returns 0 when disabled", () => {
    expect(reactionDelay({ ...cfg, enabled: false })).toBe(0);
  });

  it("returns a value within [min, max]", () => {
    for (let i = 0; i < 100; i++) {
      const delay = reactionDelay(cfg);
      expect(delay).toBeGreaterThanOrEqual(cfg.reactMinMs);
      expect(delay).toBeLessThanOrEqual(cfg.reactMaxMs);
    }
  });

  it("biases toward the lower end (min of two uniforms)", () => {
    // With min-of-two, the mean should be noticeably below the midpoint
    const samples: number[] = [];
    for (let i = 0; i < 1000; i++) samples.push(reactionDelay(cfg));
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    const midpoint = (cfg.reactMinMs + cfg.reactMaxMs) / 2;
    expect(mean).toBeLessThan(midpoint);
  });
});

describe("pauseHuman", () => {
  it("resolves (eventually) when enabled", async () => {
    const cfg: HumanizerConfig = {
      enabled: true,
      reactMinMs: 10,
      reactMaxMs: 20,
      typingCps: 7,
    };
    await expect(pauseHuman(cfg)).resolves.toBeUndefined();
  });

  it("resolves immediately when disabled", async () => {
    const cfg: HumanizerConfig = {
      enabled: false,
      reactMinMs: 1000,
      reactMaxMs: 2000,
      typingCps: 7,
    };
    const start = Date.now();
    await pauseHuman(cfg);
    expect(Date.now() - start).toBeLessThan(20);
  });
});

describe("typingDelayMs", () => {
  const cfg: HumanizerConfig = {
    enabled: true,
    reactMinMs: 180,
    reactMaxMs: 520,
    typingCps: 10,
  };

  it("returns 0 when disabled", () => {
    expect(typingDelayMs("hello", { ...cfg, enabled: false })).toBe(0);
  });

  it("scales with text length", () => {
    const short = typingDelayMs("hi", cfg);
    const long = typingDelayMs("hello world this is a longer message", cfg);
    expect(long).toBeGreaterThan(short);
  });

  it("clamps very long messages to 6000ms", () => {
    const huge = typingDelayMs("x".repeat(10000), cfg);
    expect(huge).toBeLessThanOrEqual(6000);
  });

  it("uses at least 2 cps (defensive against misconfiguration)", () => {
    const slowCfg = { ...cfg, typingCps: 0 };
    const delay = typingDelayMs("hello", slowCfg);
    expect(delay).toBeGreaterThan(0);
  });
});

describe("chance", () => {
  it("always returns false for p=0", () => {
    for (let i = 0; i < 100; i++) expect(chance(0)).toBe(false);
  });

  it("always returns true for p=1", () => {
    for (let i = 0; i < 100; i++) expect(chance(1)).toBe(true);
  });

  it("returns roughly 50% true for p=0.5 over many trials", () => {
    let trues = 0;
    const trials = 10000;
    for (let i = 0; i < trials; i++) if (chance(0.5)) trues++;
    const ratio = trues / trials;
    expect(ratio).toBeGreaterThan(0.45);
    expect(ratio).toBeLessThan(0.55);
  });
});
