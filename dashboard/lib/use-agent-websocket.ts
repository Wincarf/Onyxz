"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type {
  AgentStatus,
  ChatMessage,
  Skill,
  WSEvent,
  ConnectionState,
} from "./types";
import { getMockStatus, getMockSkills, tickMockStatus, randomMockChat } from "./mock-data";

const WS_URL =
  typeof window !== "undefined"
    ? `ws://${window.location.hostname}:8000/ws`
    : "ws://localhost:8000/ws";

const REST_URL =
  typeof window !== "undefined"
    ? `http://${window.location.hostname}:8000`
    : "http://localhost:8000";

const RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 15000];

export interface UseAgentWebSocket {
  status: AgentStatus | null;
  skills: Skill[];
  chat: ChatMessage[];
  connectionState: ConnectionState;
  isMock: boolean;
  start: () => void;
  stop: () => void;
  sendCommand: (cmd: string) => void;
}

export function useAgentWebSocket(): UseAgentWebSocket {
  const [status, setStatus] = useState<AgentStatus | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [connectionState, setConnectionState] = useState<ConnectionState>("connecting");
  const [isMock, setIsMock] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mockTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Add a chat message (capped at 50)
  const addChat = useCallback((msg: ChatMessage) => {
    setChat((prev) => [...prev.slice(-49), msg]);
  }, []);

  // Handle an incoming WS event
  const handleEvent = useCallback(
    (event: WSEvent) => {
      switch (event.type) {
        case "snapshot":
        case "state":
          setStatus(event.data);
          break;
        case "chat":
          addChat({
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            username: event.data.username,
            message: event.data.message,
            timestamp: event.timestamp,
            isAgent: event.data.username === "Fongen" || event.data.username.toLowerCase() === "agent",
          });
          break;
        case "skills":
          setSkills(event.data.skills);
          break;
        case "goal":
          // Optionally push a chat-like message when a goal completes
          if (event.data.event === "succeeded" && event.data.result?.success) {
            addChat({
              id: `goal_${Date.now()}`,
              username: "Fongen",
              message: `✓ ${event.data.result.message}`,
              timestamp: event.timestamp,
              isAgent: true,
            });
          }
          break;
        case "command_ack":
          // No-op — UI updates from next "state" event
          break;
        case "pong":
          break;
      }
    },
    [addChat],
  );

  // Connect to the WebSocket
  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    setConnectionState("connecting");
    try {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        reconnectAttemptRef.current = 0;
        setConnectionState("connected");
        setIsMock(false);
        // Stop mock driver if it was running
        if (mockTimerRef.current) {
          clearInterval(mockTimerRef.current);
          mockTimerRef.current = null;
        }
      };

      ws.onmessage = (e) => {
        try {
          const event: WSEvent = JSON.parse(e.data);
          handleEvent(event);
        } catch {
          // Ignore malformed messages
        }
      };

      ws.onclose = () => {
        setConnectionState("disconnected");
        wsRef.current = null;
        scheduleReconnect();
      };

      ws.onerror = () => {
        // onclose will fire next
      };
    } catch {
      setConnectionState("disconnected");
      scheduleReconnect();
    }
  }, [handleEvent]);

  // Schedule a reconnect with exponential backoff
  const scheduleReconnect = useCallback(() => {
    if (reconnectTimerRef.current) return;
    const attempt = reconnectAttemptRef.current;
    const delay = RECONNECT_DELAYS[Math.min(attempt, RECONNECT_DELAYS.length - 1)];
    reconnectAttemptRef.current += 1;

    // After 2 failed attempts, fall back to mock mode so the UI is alive
    if (attempt >= 2 && !mockTimerRef.current) {
      startMockMode();
    }

    reconnectTimerRef.current = setTimeout(() => {
      reconnectTimerRef.current = null;
      connect();
    }, delay);
  }, [connect]);

  // Start mock mode — generate fake events so the dashboard is alive without a backend
  const startMockMode = useCallback(() => {
    setIsMock(true);
    setConnectionState("mock");
    setStatus(getMockStatus());
    setSkills(getMockSkills());
    // Seed some chat
    for (let i = 0; i < 5; i++) {
      const msg = randomMockChat();
      msg.timestamp = new Date(Date.now() - (5 - i) * 30000).toISOString();
      setChat((prev) => [...prev, msg]);
    }
    if (mockTimerRef.current) clearInterval(mockTimerRef.current);
    mockTimerRef.current = setInterval(() => {
      setStatus((prev) => (prev ? tickMockStatus({ ...prev }) : getMockStatus()));
      if (Math.random() < 0.3) {
        setChat((prev) => [...prev.slice(-49), randomMockChat()]);
      }
    }, 3000);
  }, []);

  // Send a command over the WebSocket
  const sendCommand = useCallback(
    (cmd: string) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ command: cmd }));
      } else if (isMock) {
        // In mock mode, toggle is_active locally
        setStatus((prev) => (prev ? { ...prev, is_active: cmd === "start" } : prev));
      }
    },
    [isMock],
  );

  const start = useCallback(() => sendCommand("start"), [sendCommand]);
  const stop = useCallback(() => sendCommand("stop"), [sendCommand]);

  // Initial connection + REST fallback for first state
  useEffect(() => {
    connect();

    // Try REST for initial state while WS is connecting
    fetch(`${REST_URL}/agent/status`)
      .then((r) => r.json())
      .then((data) => {
        setStatus((prev) => prev ?? data);
      })
      .catch(() => {
        // Backend not reachable — mock mode will kick in
      });

    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (mockTimerRef.current) clearInterval(mockTimerRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    status,
    skills,
    chat,
    connectionState,
    isMock,
    start,
    stop,
    sendCommand,
  };
}
