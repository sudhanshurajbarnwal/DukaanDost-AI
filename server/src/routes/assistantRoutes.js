import express from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  getInventory,
  getSalesSummary,
  getStatus,
  getSummary,
  postChat,
} from '../controllers/assistantController.js';
import { requireAuth, resolveOwnedShop } from '../middleware/authMiddleware.js';

const router = express.Router();

const assistantChatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many AI assistant requests from this IP. Please wait a minute and try again.',
    code: 'RATE_LIMITED',
  },
});

router.post('/chat', assistantChatLimiter, requireAuth, resolveOwnedShop, postChat);
router.get('/sales-summary', requireAuth, resolveOwnedShop, getSalesSummary);
router.get('/inventory', getInventory);
router.get('/summary', getSummary);
router.get('/status', getStatus);

export default router;
