'use client';

import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

export function useSocket(options: {
  rooms?: Array<{ event: string; payload?: string }>;
  onEvents?: Record<string, (data: unknown) => void>;
}) {
  const socketRef = useRef<Socket | null>(null);
  const handlersRef = useRef(options.onEvents);
  handlersRef.current = options.onEvents;

  const roomsKey = JSON.stringify(options.rooms || []);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });
    socketRef.current = socket;

    const joinRooms = () => {
      const parsedRooms = JSON.parse(roomsKey) as Array<{ event: string; payload?: string }>;
      for (const room of parsedRooms) {
        if (room.payload !== undefined) {
          socket.emit(room.event, room.payload);
        } else {
          socket.emit(room.event);
        }
      }
    };

    socket.on('connect', joinRooms);

    const eventNames = Object.keys(handlersRef.current || {});
    const listeners = new Map<string, (data: unknown) => void>();

    for (const ev of eventNames) {
      const listener = (data: unknown) => {
        handlersRef.current?.[ev]?.(data);
      };
      listeners.set(ev, listener);
      socket.on(ev, listener);
    }

    return () => {
      socket.off('connect', joinRooms);
      for (const [ev, listener] of listeners.entries()) {
        socket.off(ev, listener);
      }
      socket.disconnect();
      socketRef.current = null;
    };
  }, [roomsKey]);

  return socketRef;
}
