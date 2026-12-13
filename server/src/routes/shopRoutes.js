import express from 'express';
import {
  clearDemoData,
  createOrCompleteShopOnboarding,
  getMyShop,
  resetDemoData,
} from '../controllers/shopController.js';
import { requireAuth, resolveOwnedShop } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(requireAuth);

router.get('/me', getMyShop);
router.post('/', createOrCompleteShopOnboarding);
router.post('/demo/reset', resolveOwnedShop, resetDemoData);
router.delete('/demo', resolveOwnedShop, clearDemoData);

export default router;
