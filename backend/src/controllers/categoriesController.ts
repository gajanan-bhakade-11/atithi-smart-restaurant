import { Request, Response } from 'express';
import { z } from 'zod';
import { Category, FoodItem } from '../models';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { recordAuditLog } from '../services/auditService';

export const categorySchema = z.object({
  name: z.string().min(2).max(80),
  slug: z.string().min(2).max(100).optional(),
  description: z.string().max(400).optional(),
  imageUrl: z.string().optional(),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

function toSlug(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const listCategories = asyncHandler(async (req: Request, res: Response) => {
  const includeInactive = req.query.includeInactive === 'true';
  const filter = includeInactive ? {} : { isActive: true };
  const categories = await Category.find(filter).sort({ displayOrder: 1, name: 1 }).lean();
  res.json({ success: true, data: categories });
});

export const createCategory = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof categorySchema>;
  const slug = payload.slug ? toSlug(payload.slug) : toSlug(payload.name);

  const category = await Category.create({
    ...payload,
    slug,
    isSampleData: false,
  });

  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'ADMIN',
    action: 'CREATE_CATEGORY',
    resourceType: 'Category',
    resourceId: String(category._id),
    details: { name: category.name },
  });

  res.status(201).json({ success: true, data: category });
});

export const updateCategory = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as Partial<z.infer<typeof categorySchema>>;
  const updates: Record<string, unknown> = { ...payload };
  if (payload.name && !payload.slug) {
    updates.slug = toSlug(payload.name);
  }
  const category = await Category.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!category) {
    throw new AppError(404, 'Category not found', 'CATEGORY_NOT_FOUND');
  }
  res.json({ success: true, data: category });
});

export const deleteCategory = asyncHandler(async (req: Request, res: Response) => {
  const linkedDishes = await FoodItem.countDocuments({ categoryId: req.params.id });
  if (linkedDishes > 0) {
    throw new AppError(
      400,
      'Cannot delete category while dishes are assigned to it. Deactivate it or reassign dishes first.',
      'CATEGORY_IN_USE'
    );
  }
  const deleted = await Category.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError(404, 'Category not found', 'CATEGORY_NOT_FOUND');
  }
  res.json({ success: true, message: 'Category deleted' });
});
