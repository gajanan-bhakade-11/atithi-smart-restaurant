import { Request, Response } from 'express';
import { z } from 'zod';
import { BanquetEnquiry } from '../models';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { dispatchN8nWorkflowEvent } from '../integrations/n8n';

export const createBanquetSchema = z.object({
  customerName: z.string().min(2).max(120),
  phone: z.string().min(8).max(20),
  email: z.string().email().optional().or(z.literal('')),
  eventType: z.string().min(2).max(100),
  preferredDate: z.string().min(4),
  guestCount: z.number().int().min(1).max(2000),
  notes: z.string().max(1000).optional(),
});

export const updateBanquetSchema = z.object({
  status: z.enum(['NEW', 'CONTACTED', 'CONFIRMED', 'CLOSED']),
});

export const createBanquetEnquiry = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof createBanquetSchema>;
  const enquiry = await BanquetEnquiry.create({
    customerName: payload.customerName,
    phone: payload.phone,
    email: payload.email || undefined,
    eventType: payload.eventType,
    preferredDate: new Date(payload.preferredDate),
    guestCount: payload.guestCount,
    notes: payload.notes,
    status: 'NEW',
  });

  await dispatchN8nWorkflowEvent({
    eventType: 'banquet.enquiry_created',
    payload: {
      enquiryId: String(enquiry._id),
      customerName: enquiry.customerName,
      phone: enquiry.phone,
      eventType: enquiry.eventType,
      guestCount: enquiry.guestCount,
    },
  });

  res.status(201).json({ success: true, data: enquiry });
});

export const listBanquetEnquiries = asyncHandler(async (_req: Request, res: Response) => {
  const enquiries = await BanquetEnquiry.find().sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: enquiries });
});

export const updateBanquetEnquiry = asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.body as z.infer<typeof updateBanquetSchema>;
  const enquiry = await BanquetEnquiry.findByIdAndUpdate(
    req.params.id,
    { $set: { status, handledBy: req.user?._id || null } },
    { new: true }
  );
  if (!enquiry) {
    throw new AppError(404, 'Banquet enquiry not found', 'ENQUIRY_NOT_FOUND');
  }
  res.json({ success: true, data: enquiry });
});
