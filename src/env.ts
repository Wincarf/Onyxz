import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Allowed environment variable names (security allowlist to prevent injection).
 * Only these keys will be loaded from .env files.
 */
const ALLOWED_ENV_KEYS = new Set([
  // LLM Settings
  "LLM_API_KEY",
  "LLM_BASE_URL",
  "LLM_MODEL",
  // Minecraft Settings
  "MC_HOST",
  "MC_PORT",
  "MC_USERNAME",
  "MC_VERSION",
  "MC_AUTH",
  // Framework Settings
  "FRAMEWORK_TS_DIR",
  // App Orchestration
  "LOOP_INTERVAL_SECONDS",
  "LOG_LEVEL",
  "AUTO_START_PLANNER",
  // Memory & Persona
  "MEMORY_DIR",
  "PLAYER_NAME",
  // Security Settings
  "DASHBOARD_URL",
  "WS_AUTH_TOKEN",
  // Humanizer Settings
  "PERSONA_NAME",
  "PERSONA_LANG",
  "HUMANIZE",
  "REACT_DELAY_MIN_MS",
  "REACT_DELAY_MAX_MS",
  "TYPING_CPS",
  // Planner Settings
  "PLANNER_BASE_URL",
  "PLANNER_API_KEY",
  "PLANNER_MODEL",
  "PLANNER_TEMPERATURE",
  "PLANNER_MAX_TOKENS",
  "PLAN_INTERVAL_MS",
  // Chat Settings
  "CHAT_MODEL",
  "CHAT_TEMPERATURE",
  "CHAT_MAX_TOKENS",
]);

/**
 * Parses a .env file line by line, loading KEY=VALUE pairs into process.env.
 * Skips comments, empty lines, and keys not in the allowlist.
 * Does not override existing environment variables.
 * 
 * @param filePath - Path to the .env file
 */
function parseEnvFile(filePath: string): void {
  try {
    const content = readFileSync(resolve(filePath), "utf-8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      
      const key = trimmed.slice(0, eqIdx).trim();
      const value = trimmed.slice(eqIdx + 1).trim();
      
      // Security: Validate key name against allowlist
      if (!ALLOWED_ENV_KEYS.has(key)) {
        console.warn(`[Security] Ignoring unknown env var '${key}' from ${filePath}`);
        continue;
      }
      
      // Only set if not already present in the real environment
      if (!(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch {
    // File not found or unreadable - rely on existing environment variables
  }
}

/**
 * Loads environment variables from .env and .env.local files.
 * Existing environment variables take precedence over file values.
 */
export function loadDefaultEnv(): void {
  parseEnvFile(".env");
  parseEnvFile(".env.local");
}

/**
 * Retrieves an integer environment variable with a default value.
 * @param key - Environment variable name
 * @param def - Default value if not set or invalid
 * @returns Parsed integer or default
 */
export function envInt(key: string, def: number): number {
  const v = process.env[key];
  if (!v) return def;
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? def : n;
}

/**
 * Retrieves a string environment variable with a default value.
 * @param key - Environment variable name
 * @param def - Default value if not set
 * @returns Environment value or default
 */
export function envStr(key: string, def: string): string {
  return process.env[key] ?? def;
}

/**
 * Retrieves a boolean environment variable with a default value.
 * Accepts "true", "1", "yes" as truthy values.
 * @param key - Environment variable name
 * @param def - Default value if not set
 * @returns Parsed boolean or default
 */
export function envBool(key: string, def: boolean): boolean {
  const v = process.env[key];
  if (v === undefined) return def;
  return v === "true" || v === "1" || v === "yes";
}

/**
 * Retrieves a temperature environment variable (stored as 0-200 integer, returns 0-2 float).
 * OpenAI API expects temperature as 0.0-2.0, but we store as integer for .env convenience.
 * @param key - Environment variable name
 * @param def - Default value (as 0-2 float)
 * @returns Parsed temperature as 0-2 float
 */
export function envTemp(key: string, def: number): number {
  return envInt(key, Math.round(def * 100)) / 100;
}
