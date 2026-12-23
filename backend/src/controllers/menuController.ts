import { Request, Response } from 'express';
import { z } from 'zod';
import { AddOn, Category, FoodItem } from '../models';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { formatPaginatedResult, getPagination } from '../utilities/pagination';
import { uploadFoodImage } from '../integrations/cloudinary';
import { recordAuditLog } from '../services/auditService';

export const foodItemSchema = z.object({
  name: z.string().min(2).max(120),
  slug: z.string().min(2).max(140).optional(),
  description: z.string().min(4).max(600),
  categoryId: z.string().min(1),
  priceInr: z.number().min(0),
  imageUrl: z.string().min(1),
  cloudinaryPublicId: z.string().optional(),
  isVeg: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  preparationTimeMins: z.number().int().min(1).max(180).default(15),
  isPopular: z.boolean().default(false),
  isRecommended: z.boolean().default(false),
  spiceLevel: z.enum(['MILD', 'MEDIUM', 'SPICY', 'NONE']).default('MEDIUM'),
  addOns: z.array(z.string()).default([]),
  customizationOptions: z
    .array(
      z.object({
        name: z.string().min(1),
        required: z.boolean().default(false),
        multiSelect: z.boolean().default(false),
        options: z.array(
          z.object({
            label: z.string().min(1),
            extraPriceInr: z.number().min(0).default(0),
          })
        ),
      })
    )
    .default([]),
  tags: z.array(z.string()).default([]),
});

export const addOnSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(250).optional(),
  priceInr: z.number().min(0),
  isVeg: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
});

function toSlug(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const listMenu = asyncHandler(async (req: Request, res: Response) => {
  const pagination = getPagination(req.query, 200);
  const filter: Record<string, unknown> = {};

  if (req.query.q && typeof req.query.q === 'string' && req.query.q.trim()) {
    const q = req.query.q.trim();
    filter.$or = [
      { name: { $regex: q, $options: 'i' } },
      { description: { $regex: q, $options: 'i' } },
      { tags: { $elemMatch: { $regex: q, $options: 'i' } } },
    ];
  }

  if (req.query.category && typeof req.query.category === 'string') {
    const catParam = req.query.category.trim();
    if (/^[0-9a-fA-F]{24}$/.test(catParam)) {
      filter.categoryId = catParam;
    } else {
      const catDoc = await Category.findOne({ slug: catParam.toLowerCase() });
      if (catDoc) {
        filter.categoryId = catDoc._id;
      } else {
        filter.categoryId = null;
      }
    }
  }

  if (req.query.isVeg === 'true') filter.isVeg = true;
  if (req.query.isVeg === 'false') filter.isVeg = false;
  if (req.query.popular === 'true') filter.isPopular = true;
  if (req.query.recommended === 'true') filter.isRecommended = true;
  if (req.query.availableOnly === 'true') filter.isAvailable = true;

  let sort: Record<string, 1 | -1> = { isPopular: -1, isRecommended: -1, name: 1 };
  if (req.query.sort === 'price_asc') sort = { priceInr: 1, name: 1 };
  if (req.query.sort === 'price_desc') sort = { priceInr: -1, name: 1 };
  if (req.query.sort === 'newest') sort = { createdAt: -1 };

  const [items, total] = await Promise.all([
    FoodItem.find(filter)
      .populate('categoryId', 'name slug displayOrder')
      .populate('addOns')
      .sort(sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    FoodItem.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: formatPaginatedResult(items, total, pagination),
  });
});

export const getMenuItem = asyncHandler(async (req: Request, res: Response) => {
  const item = await FoodItem.findById(req.params.id)
    .populate('categoryId', 'name slug')
    .populate('addOns')
    .lean();
  if (!item) {
    throw new AppError(404, 'Dish not found', 'DISH_NOT_FOUND');
  }
  res.json({ success: true, data: item });
});

export const createMenuItem = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof foodItemSchema>;
  const category = await Category.findById(payload.categoryId);
  if (!category) {
    throw new AppError(400, 'Selected category does not exist', 'CATEGORY_NOT_FOUND');
  }

  let slug = payload.slug ? toSlug(payload.slug) : toSlug(payload.name);
  if (await FoodItem.exists({ slug })) {
    slug = `${slug}-${Date.now().toString().slice(-4)}`;
  }

  const item = await FoodItem.create({
    ...payload,
    slug,
    isSampleData: false,
  });

  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'ADMIN',
    action: 'CREATE_MENU_ITEM',
    resourceType: 'FoodItem',
    resourceId: String(item._id),
    details: { name: item.name, priceInr: item.priceInr },
  });

  const populated = await FoodItem.findById(item._id)
    .populate('categoryId', 'name slug')
    .populate('addOns');

  res.status(201).json({ success: true, data: populated });
});

export const updateMenuItem = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as Partial<z.infer<typeof foodItemSchema>>;
  const item = await FoodItem.findByIdAndUpdate(
    req.params.id,
    { $set: { ...payload, isSampleData: false } },
    { new: true, runValidators: true }
  )
    .populate('categoryId', 'name slug')
    .populate('addOns');

  if (!item) {
    throw new AppError(404, 'Dish not found', 'DISH_NOT_FOUND');
  }

  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'ADMIN',
    action: 'UPDATE_MENU_ITEM',
    resourceType: 'FoodItem',
    resourceId: String(item._id),
    details: { updatedFields: Object.keys(payload) },
  });

  res.json({ success: true, data: item });
});

export const toggleAvailability = asyncHandler(async (req: Request, res: Response) => {
  const { isAvailable } = z.object({ isAvailable: z.boolean() }).parse(req.body);
  const item = await FoodItem.findByIdAndUpdate(
    req.params.id,
    { $set: { isAvailable } },
    { new: true }
  );
  if (!item) {
    throw new AppError(404, 'Dish not found', 'DISH_NOT_FOUND');
  }
  res.json({ success: true, data: item });
});

export const deleteMenuItem = asyncHandler(async (req: Request, res: Response) => {
  const deleted = await FoodItem.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError(404, 'Dish not found', 'DISH_NOT_FOUND');
  }
  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'ADMIN',
    action: 'DELETE_MENU_ITEM',
    resourceType: 'FoodItem',
    resourceId: req.params.id,
    details: { name: deleted.name },
  });
  res.json({ success: true, message: 'Dish deleted' });
});

export const uploadMenuImage = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) {
    throw new AppError(400, 'Image file is required', 'IMAGE_REQUIRED');
  }
  const result = await uploadFoodImage({
    buffer: req.file.buffer,
    mimetype: req.file.mimetype,
    originalName: req.file.originalname,
  });
  res.status(201).json({ success: true, data: result });
});

export const listAddOns = asyncHandler(async (_req: Request, res: Response) => {
  const addOns = await AddOn.find().sort({ name: 1 }).lean();
  res.json({ success: true, data: addOns });
});

export const createAddOn = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof addOnSchema>;
  const addOn = await AddOn.create(payload);
  res.status(201).json({ success: true, data: addOn });
});

export const updateAddOn = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as Partial<z.infer<typeof addOnSchema>>;
  const addOn = await AddOn.findByIdAndUpdate(
    req.params.id,
    { $set: payload },
    { new: true, runValidators: true }
  );
  if (!addOn) {
    throw new AppError(404, 'Add-on not found', 'ADDON_NOT_FOUND');
  }
  res.json({ success: true, data: addOn });
});

export const deleteAddOn = asyncHandler(async (req: Request, res: Response) => {
  const deleted = await AddOn.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError(404, 'Add-on not found', 'ADDON_NOT_FOUND');
  }
  res.json({ success: true, message: 'Add-on deleted' });
});
