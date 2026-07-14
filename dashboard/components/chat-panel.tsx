"use client";

import { useEffect, useRef } from "react";
import { MessageSquare } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { cn, formatTime } from "@/lib/utils";
import type { ChatMessage } from "@/lib/types";

interface ChatPanelProps {
  messages: ChatMessage[];
}

export function ChatPanel({ messages }: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <Card className="flex-1">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="h-3.5 w-3.5 text-cyan-400" />
          Chat Stream
        </CardTitle>
        <span className="text-[10px] font-mono text-zinc-500">
          {messages.length} msg
        </span>
      </CardHeader>
      <CardContent className="p-0">
        <div
          ref={scrollRef}
          className="h-48 overflow-y-auto scrollbar-thin px-4 py-2 space-y-1.5"
        >
          {messages.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-600">
              No chat messages yet
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-2 text-xs",
                  msg.isAgent ? "flex-row-reverse" : "flex-row",
                )}
              >
                <div
                  className={cn(
                    "max-w-[75%] rounded-md px-2.5 py-1",
                    msg.isAgent
                      ? "bg-cyan-500/10 text-cyan-100"
                      : "bg-zinc-800/60 text-zinc-300",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "text-[10px] font-mono",
                        msg.isAgent ? "text-cyan-400" : "text-zinc-500",
                      )}
                    >
                      {msg.username}
                    </span>
                    <span className="text-[9px] text-zinc-600">
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>
                  <p className="mt-0.5">{msg.message}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
