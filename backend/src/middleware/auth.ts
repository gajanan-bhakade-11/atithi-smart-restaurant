import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ADMIN_ROLES, KITCHEN_ROLES, UserRole } from '@atithi/shared';
import { env } from '../config/env';
import { User, IUser } from '../models';
import { AppError } from './errorHandler';

export interface AuthJwtPayload {
  sub: string;
  role: UserRole;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: IUser;
    }
  }
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = cookieHeader.split(';').map((c) => c.trim());
    for (const cookie of cookies) {
      if (cookie.startsWith('atithi_token=')) {
        return decodeURIComponent(cookie.slice('atithi_token='.length));
      }
    }
  }
  return null;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }

    const decoded = jwt.verify(token, env.jwtSecret) as AuthJwtPayload;
    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      return next(new AppError(401, 'Invalid or inactive account', 'UNAUTHORIZED'));
    }

    req.user = user;
    next();
  } catch {
    next(new AppError(401, 'Invalid or expired authentication token', 'UNAUTHORIZED'));
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const decoded = jwt.verify(token, env.jwtSecret) as AuthJwtPayload;
    const user = await User.findById(decoded.sub);
    if (user && user.isActive) {
      req.user = user;
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.roleName)) {
      return next(
        new AppError(403, 'Insufficient permissions for this resource', 'FORBIDDEN')
      );
    }
    next();
  };
}

export const requireAdmin = authorize(...ADMIN_ROLES);
export const requireKitchen = authorize(...KITCHEN_ROLES);
export const requireSuperAdmin = authorize(UserRole.SUPER_ADMIN, UserRole.RESTAURANT_ADMIN);
