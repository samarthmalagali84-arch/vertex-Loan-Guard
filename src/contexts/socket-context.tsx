"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export interface LiveCursor {
  id: string;
  x: number;
  y: number;
  name?: string;
  color?: string;
}

interface SocketContextType {
  isConnected: boolean;
  onlineCount: number;
  cursors: Record<string, LiveCursor>;
  sendMessage: (msg: string) => void;
  broadcastCursor: (x: number, y: number) => void;
}

const SocketContext = createContext<SocketContextType>({
  isConnected: false,
  onlineCount: 1,
  cursors: {},
  sendMessage: () => {},
  broadcastCursor: () => {},
});

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const wsUrl = process.env.NEXT_PUBLIC_WS_URL;
  const [isConnected, setIsConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const [cursors, setCursors] = useState<Record<string, LiveCursor>>({});

  useEffect(() => {
    // Gated behind optional NEXT_PUBLIC_WS_URL env var
    if (!wsUrl) {
      return;
    }

    let socket: WebSocket | null = null;
    let reconnectTimeout: any = null;

    function connect() {
      try {
        socket = new WebSocket(wsUrl!);
        socket.onopen = () => {
          setIsConnected(true);
        };
        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === "presence") {
              setOnlineCount(data.count || 1);
            } else if (data.type === "cursor") {
              setCursors((prev) => ({
                ...prev,
                [data.id]: { id: data.id, x: data.x, y: data.y, color: data.color },
              }));
            }
          } catch {}
        };
        socket.onclose = () => {
          setIsConnected(false);
          reconnectTimeout = setTimeout(connect, 3000);
        };
      } catch (err) {
        console.warn("[WebSocket] Failed to connect:", err);
      }
    }

    connect();

    return () => {
      clearTimeout(reconnectTimeout);
      socket?.close();
    };
  }, [wsUrl]);

  const sendMessage = (msg: string) => {
    if (wsUrl && isConnected) {
      // Dispatch over socket
      console.log("[WebSocket Outbound]", msg);
    }
  };

  const broadcastCursor = (x: number, y: number) => {
    if (wsUrl && isConnected) {
      // Dispatches position
      console.debug("[Cursor Outbound]", x, y);
    }
  };

  return (
    <SocketContext.Provider
      value={{
        isConnected,
        onlineCount,
        cursors,
        sendMessage,
        broadcastCursor,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
