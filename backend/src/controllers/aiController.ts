import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler';
import { askRestaurantAssistant } from '../integrations/gemini';

export const aiChatSchema = z.object({
  message: z.string().min(1).max(600),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        text: z.string().max(2000),
      })
    )
    .optional(),
});

export const chatWithAssistant = asyncHandler(async (req: Request, res: Response) => {
  const { message, history } = req.body as z.infer<typeof aiChatSchema>;
  const result = await askRestaurantAssistant({ message, history });
  res.json({ success: true, data: result });
});
