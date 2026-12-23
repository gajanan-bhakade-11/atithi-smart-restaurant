import { Request, Response } from 'express';
import { PipelineStage } from 'mongoose';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { UserRole } from '@atithi/shared';
import { Order, Review, Role, User } from '../models';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { formatPaginatedResult, getPagination } from '../utilities/pagination';
import { recordAuditLog } from '../services/auditService';

export const createUserSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().min(8).max(20),
  password: z.string().min(8).max(100),
  roleName: z.enum([
    UserRole.RESTAURANT_ADMIN,
    UserRole.MANAGER,
    UserRole.KITCHEN_STAFF,
    UserRole.CUSTOMER,
  ]),
});

export const updateUserSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  phone: z.string().min(8).max(20).optional(),
  isActive: z.boolean().optional(),
  roleName: z
    .enum([
      UserRole.RESTAURANT_ADMIN,
      UserRole.MANAGER,
      UserRole.KITCHEN_STAFF,
      UserRole.CUSTOMER,
    ])
    .optional(),
});

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const pagination = getPagination(req.query);
  const filter: Record<string, unknown> = {};
  if (req.query.role) {
    filter.roleName = req.query.role;
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: formatPaginatedResult(items, total, pagination),
  });
});

export const createStaffUser = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof createUserSchema>;
  const existing = await User.findOne({ email: payload.email.toLowerCase() });
  if (existing) {
    throw new AppError(409, 'Email already registered', 'EMAIL_EXISTS');
  }

  const roleDoc = await Role.findOne({ name: payload.roleName });
  if (!roleDoc) {
    throw new AppError(400, 'Role not found', 'ROLE_NOT_FOUND');
  }

  const passwordHash = await bcrypt.hash(payload.password, 10);
  const user = await User.create({
    name: payload.name,
    email: payload.email.toLowerCase(),
    phone: payload.phone,
    passwordHash,
    roleId: roleDoc._id,
    roleName: payload.roleName,
    isActive: true,
  });

  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'ADMIN',
    action: 'CREATE_USER',
    resourceType: 'User',
    resourceId: String(user._id),
    details: { roleName: payload.roleName, email: user.email },
  });

  res.status(201).json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      roleName: user.roleName,
      isActive: user.isActive,
    },
  });
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof updateUserSchema>;
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  if (payload.roleName) {
    const roleDoc = await Role.findOne({ name: payload.roleName });
    if (!roleDoc) throw new AppError(400, 'Role not found', 'ROLE_NOT_FOUND');
    user.roleId = roleDoc._id as never;
    user.roleName = payload.roleName;
  }

  if (payload.name !== undefined) user.name = payload.name;
  if (payload.phone !== undefined) user.phone = payload.phone;
  if (payload.isActive !== undefined) user.isActive = payload.isActive;

  await user.save();

  res.json({ success: true, data: user });
});

export const listCustomerProfiles = asyncHandler(async (req: Request, res: Response) => {
  const pagination = getPagination(req.query);
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  const matchStage: Record<string, unknown> = {};
  if (search) {
    matchStage.$or = [
      { customerName: { $regex: search, $options: 'i' } },
      { customerPhone: { $regex: search, $options: 'i' } },
    ];
  }

  const pipeline: PipelineStage[] = [
    { $match: matchStage },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: '$customerPhone',
        customerName: { $first: '$customerName' },
        customerPhone: { $first: '$customerPhone' },
        totalOrders: { $sum: 1 },
        totalSpentInr: { $sum: '$grandTotalInr' },
        lastOrderAt: { $first: '$createdAt' },
        recentOrders: {
          $push: {
            orderNumber: '$orderNumber',
            tableNumber: '$tableNumber',
            grandTotalInr: '$grandTotalInr',
            status: '$status',
            createdAt: '$createdAt',
          },
        },
      },
    },
    { $sort: { lastOrderAt: -1 } },
  ];

  const allProfiles = await Order.aggregate(pipeline);
  const total = allProfiles.length;
  const paged = allProfiles.slice(pagination.skip, pagination.skip + pagination.limit);

  // Attach feedback history per customer phone
  const phones = paged.map((p) => p.customerPhone);
  const reviews = await Review.find({ customerPhone: { $in: phones } })
    .sort({ createdAt: -1 })
    .lean();

  const reviewByPhone = new Map<string, typeof reviews>();
  for (const r of reviews) {
    const list = reviewByPhone.get(r.customerPhone) || [];
    list.push(r);
    reviewByPhone.set(r.customerPhone, list);
  }

  const enriched = paged.map((p) => ({
    ...p,
    totalSpentInr: Math.round(p.totalSpentInr * 100) / 100,
    recentOrders: p.recentOrders.slice(0, 10),
    feedbackHistory: reviewByPhone.get(p.customerPhone) || [],
  }));

  res.json({
    success: true,
    data: formatPaginatedResult(enriched, total, pagination),
  });
});
