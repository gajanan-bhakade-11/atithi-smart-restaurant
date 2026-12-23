import { Router } from 'express';
import { aiChatSchema, chatWithAssistant } from '../controllers/aiController';
import { aiLimiter } from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';

const router = Router();

router.post('/chat', aiLimiter, validateBody(aiChatSchema), chatWithAssistant);

export default router;
