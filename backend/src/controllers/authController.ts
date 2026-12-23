import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { UserRole } from '@atithi/shared';
import { Role, User } from '../models';
import { env } from '../config/env';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { recordAuditLog } from '../services/auditService';

export const loginSchema = z.object({
  identifier: z.string().min(3, 'Email or phone number is required'),
  password: z.string().min(4, 'Password is required'),
});

export const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().optional(),
  phone: z.string().min(8).max(20),
  password: z.string().min(6).max(100),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(100),
});

function signUserToken(user: { _id: unknown; roleName: UserRole; name: string }) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.roleName,
      name: user.name,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
  );
}

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { identifier, password } = req.body as z.infer<typeof loginSchema>;
  const cleanId = identifier.trim().toLowerCase();

  const user = await User.findOne({
    $or: [{ email: cleanId }, { phone: identifier.trim() }],
  }).select('+passwordHash');

  if (!user || !user.isActive) {
    throw new AppError(401, 'Invalid credentials or inactive account', 'INVALID_CREDENTIALS');
  }

  const valid = await user.comparePassword(password);
  if (!valid) {
    throw new AppError(401, 'Invalid credentials', 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signUserToken(user);

  res.cookie('atithi_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: 12 * 60 * 60 * 1000,
  });

  await recordAuditLog({
    actorId: user._id as never,
    actorRole: user.roleName,
    action: 'LOGIN',
    resourceType: 'User',
    resourceId: String(user._id),
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({
    success: true,
    data: {
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        roleName: user.roleName,
      },
    },
  });
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, phone, password } = req.body as z.infer<typeof registerSchema>;

  if (email) {
    const existingEmail = await User.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS');
    }
  }

  const customerRole = await Role.findOne({ name: UserRole.CUSTOMER });
  if (!customerRole) {
    throw new AppError(500, 'Customer role is not initialized', 'ROLE_MISSING');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email: email?.toLowerCase(),
    phone,
    passwordHash,
    roleId: customerRole._id,
    roleName: UserRole.CUSTOMER,
    isActive: true,
  });

  const token = signUserToken(user);
  res.status(201).json({
    success: true,
    data: {
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        roleName: user.roleName,
      },
    },
  });
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  res.json({
    success: true,
    data: {
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
        roleName: req.user.roleName,
        lastLoginAt: req.user.lastLoginAt,
      },
    },
  });
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  res.clearCookie('atithi_token');
  res.json({ success: true, message: 'Logged out successfully' });
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  const valid = await user.comparePassword(currentPassword);
  if (!valid) {
    throw new AppError(400, 'Current password is incorrect', 'INVALID_PASSWORD');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();

  res.json({ success: true, message: 'Password updated successfully' });
});
