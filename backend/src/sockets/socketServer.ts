import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { SOCKET_EVENTS } from '@atithi/shared';
import { env } from '../config/env';
import { logger } from '../utilities/logger';

let io: SocketIOServer | null = null;

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.on('connection', (socket: Socket) => {
    logger.debug('Socket connected', { socketId: socket.id });

    socket.on(SOCKET_EVENTS.JOIN_KITCHEN, () => {
      socket.join('kitchen');
    });

    socket.on(SOCKET_EVENTS.JOIN_ADMIN, () => {
      socket.join('admin');
    });

    socket.on(SOCKET_EVENTS.JOIN_ORDER, (orderNumber: string) => {
      if (typeof orderNumber === 'string' && orderNumber.trim()) {
        socket.join(`order:${orderNumber.trim().toUpperCase()}`);
      }
    });

    socket.on(SOCKET_EVENTS.JOIN_TABLE, (tableNumber: string) => {
      if (typeof tableNumber === 'string' && tableNumber.trim()) {
        socket.join(`table:${tableNumber.trim().toUpperCase()}`);
      }
    });

    socket.on('disconnect', () => {
      logger.debug('Socket disconnected', { socketId: socket.id });
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitOrderCreated(order: Record<string, unknown>) {
  if (!io) return;
  io.to('kitchen').to('admin').emit(SOCKET_EVENTS.ORDER_CREATED, order);
  if (typeof order.tableNumber === 'string') {
    io.to(`table:${order.tableNumber.toUpperCase()}`).emit(SOCKET_EVENTS.ORDER_CREATED, order);
  }
}

export function emitOrderStatusChanged(order: Record<string, unknown>) {
  if (!io) return;
  io.to('kitchen').to('admin').emit(SOCKET_EVENTS.ORDER_STATUS_CHANGED, order);
  if (typeof order.orderNumber === 'string') {
    io.to(`order:${order.orderNumber.toUpperCase()}`).emit(SOCKET_EVENTS.ORDER_STATUS_CHANGED, order);
  }
  if (typeof order.tableNumber === 'string') {
    io.to(`table:${order.tableNumber.toUpperCase()}`).emit(SOCKET_EVENTS.ORDER_STATUS_CHANGED, order);
  }
}

export function emitPaymentUpdated(payload: Record<string, unknown>) {
  if (!io) return;
  io.to('admin').to('kitchen').emit(SOCKET_EVENTS.PAYMENT_UPDATED, payload);
  if (typeof payload.orderNumber === 'string') {
    io.to(`order:${payload.orderNumber.toUpperCase()}`).emit(SOCKET_EVENTS.PAYMENT_UPDATED, payload);
  }
}

export function emitTableUpdated(table: Record<string, unknown>) {
  if (!io) return;
  io.to('admin').to('kitchen').emit(SOCKET_EVENTS.TABLE_UPDATED, table);
}

export function emitLowStockAlert(item: Record<string, unknown>) {
  if (!io) return;
  io.to('admin').emit(SOCKET_EVENTS.LOW_STOCK_ALERT, item);
}

export function emitReviewCreated(review: Record<string, unknown>) {
  if (!io) return;
  io.to('admin').emit(SOCKET_EVENTS.NEW_REVIEW, review);
}
