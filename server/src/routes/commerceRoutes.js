import express from 'express';
import {
  createExpense,
  createProduct,
  createSale,
  deleteProduct,
  getDashboardSummary,
  listExpenses,
  listProducts,
  listSales,
  updateProduct,
} from '../controllers/commerceController.js';
import { requireAuth, resolveOwnedShop } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(requireAuth, resolveOwnedShop);

router.get('/products', listProducts);
router.post('/products', createProduct);
router.put('/products/:id', updateProduct);
router.delete('/products/:id', deleteProduct);

router.get('/sales', listSales);
router.post('/sales', createSale);

router.get('/expenses', listExpenses);
router.post('/expenses', createExpense);

router.get('/dashboard/summary', getDashboardSummary);

export default router;
