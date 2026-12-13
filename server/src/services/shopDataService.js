import { z } from 'zod';
import { paiseToRupees, rupeesToPaise } from './inventoryService.js';

export const ShopOnboardingSchema = z.object({
  ownerName: z.string().trim().min(1, 'Owner name is required').max(100),
  shopName: z.string().trim().min(1, 'Shop name is required').max(120),
  phone: z.string().trim().min(6, 'Valid phone number is required').max(20),
  businessType: z.string().trim().min(1, 'Business category is required').max(80),
  address: z.string().trim().min(1, 'Shop address is required').max(250),
  gstNumber: z.string().trim().max(20).optional().nullable(),
  seedDemo: z.boolean().optional().default(true),
});

const ProductBaseFields = {
  name: z.string().trim().min(1, 'Product name is required').max(120),
  category: z.string().trim().min(1).max(80),
  sku: z.string().trim().max(60).nullable(),
  quantity: z.coerce.number().int('Quantity must be a whole number').min(0, 'Quantity cannot be negative'),
  costPrice: z.coerce.number().min(0, 'Cost price cannot be negative'),
  sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative'),
  reorderLevel: z.coerce.number().int().min(0),
  unit: z.string().trim().min(1).max(30),
};

export const ProductCreateSchema = z.object({
  name: ProductBaseFields.name,
  category: ProductBaseFields.category.optional().default('General'),
  sku: ProductBaseFields.sku.optional(),
  quantity: ProductBaseFields.quantity,
  costPrice: ProductBaseFields.costPrice,
  sellingPrice: ProductBaseFields.sellingPrice,
  reorderLevel: ProductBaseFields.reorderLevel.optional().default(5),
  unit: ProductBaseFields.unit.optional().default('piece'),
});

export const ProductUpdateSchema = z
  .object(ProductBaseFields)
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const SaleCreateSchema = z.object({
  paymentMethod: z.enum(['Cash', 'UPI', 'Udhaar']).optional().default('Cash'),
  customerName: z.string().trim().max(120).optional().nullable(),
  idempotencyKey: z.string().trim().min(4).max(120).optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid('Invalid product ID'),
        quantity: z.coerce.number().int('Quantity must be a whole number').positive('Quantity must be greater than 0'),
        unitPrice: z.coerce.number().min(0, 'Unit price cannot be negative').optional(),
      })
    )
    .min(1, 'At least one item is required')
    .max(50),
});

export const ExpenseCreateSchema = z.object({
  title: z.string().trim().min(1, 'Expense title is required').max(150),
  category: z.string().trim().min(1).max(80).optional().default('Other'),
  amount: z.coerce.number().positive('Expense amount must be greater than 0').max(10000000),
  paymentMethod: z.enum(['Cash', 'UPI', 'Bank Transfer']).optional().default('Cash'),
  notes: z.string().trim().max(300).optional().nullable(),
});

function formatDayKey(date) {
  return date.toISOString().slice(0, 10);
}

function formatMonthKey(date) {
  return date.toISOString().slice(0, 7);
}

/**
 * Deterministic dashboard & report metrics computed in integer paise from database rows.
 */
export function computeDashboardSummary({ products = [], sales = [], expenses = [] }) {
  const now = new Date();
  const todayKey = formatDayKey(now);

  let todayBills = 0;
  let todayRevenuePaise = 0;
  let todayProfitPaise = 0;

  let totalRevenuePaise = 0;
  let totalCostPaise = 0;
  let totalGrossProfitPaise = 0;

  let demoSalesCount = 0;
  let demoExpensesCount = 0;
  let demoProductsCount = 0;

  // Build 7-day rolling bucket map
  const dailyMap = new Map();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = formatDayKey(d);
    dailyMap.set(key, {
      date: key,
      label: i === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' }),
      salesPaise: 0,
      profitPaise: 0,
      expensesPaise: 0,
    });
  }

  // Build 6-month rolling bucket map
  const monthlyMap = new Map();
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = formatMonthKey(d);
    monthlyMap.set(key, {
      month: key,
      label: d.toLocaleDateString('en-IN', { month: 'short' }),
      revenuePaise: 0,
      profitPaise: 0,
      expensesPaise: 0,
    });
  }

  for (const sale of sales) {
    const revPaise = rupeesToPaise(sale.total_amount);
    const costPaise = rupeesToPaise(sale.total_cost);
    const profitPaise = rupeesToPaise(sale.gross_profit);
    if (sale.is_demo) demoSalesCount += 1;

    totalRevenuePaise += revPaise;
    totalCostPaise += costPaise;
    totalGrossProfitPaise += profitPaise;

    const createdAt = new Date(sale.created_at);
    const dayKey = formatDayKey(createdAt);
    const monthKey = formatMonthKey(createdAt);

    if (dayKey === todayKey) {
      todayBills += 1;
      todayRevenuePaise += revPaise;
      todayProfitPaise += profitPaise;
    }

    if (dailyMap.has(dayKey)) {
      const bucket = dailyMap.get(dayKey);
      bucket.salesPaise += revPaise;
      bucket.profitPaise += profitPaise;
    }

    if (monthlyMap.has(monthKey)) {
      const bucket = monthlyMap.get(monthKey);
      bucket.revenuePaise += revPaise;
      bucket.profitPaise += profitPaise;
    }
  }

  let totalExpensesPaise = 0;
  for (const exp of expenses) {
    const expPaise = rupeesToPaise(exp.amount);
    if (exp.is_demo) demoExpensesCount += 1;
    totalExpensesPaise += expPaise;

    const createdAt = new Date(exp.created_at);
    const dayKey = formatDayKey(createdAt);
    const monthKey = formatMonthKey(createdAt);

    if (dailyMap.has(dayKey)) {
      dailyMap.get(dayKey).expensesPaise += expPaise;
    }
    if (monthlyMap.has(monthKey)) {
      monthlyMap.get(monthKey).expensesPaise += expPaise;
    }
  }

  let inventoryCostValuePaise = 0;
  const lowStockProducts = [];

  for (const product of products) {
    if (product.is_demo) demoProductsCount += 1;
    inventoryCostValuePaise += Number(product.quantity || 0) * rupeesToPaise(product.cost_price);
    if (Number(product.quantity) <= Number(product.reorder_level)) {
      lowStockProducts.push(product);
    }
  }

  const netOperatingProfitPaise = totalGrossProfitPaise - totalExpensesPaise;

  return {
    metrics: {
      todayBills,
      todayRevenue: paiseToRupees(todayRevenuePaise),
      todayGrossProfit: paiseToRupees(todayProfitPaise),
      totalBills: sales.length,
      totalRevenue: paiseToRupees(totalRevenuePaise),
      totalCost: paiseToRupees(totalCostPaise),
      grossProfit: paiseToRupees(totalGrossProfitPaise),
      totalExpenses: paiseToRupees(totalExpensesPaise),
      netOperatingProfit: paiseToRupees(netOperatingProfitPaise),
      totalProducts: products.length,
      lowStockCount: lowStockProducts.length,
      inventoryCostValue: paiseToRupees(inventoryCostValuePaise),
    },
    lowStockProducts,
    recentTransactions: sales.slice(0, 5),
    weeklySeries: Array.from(dailyMap.values()).map((d) => ({
      label: d.label,
      sales: paiseToRupees(d.salesPaise),
      profit: paiseToRupees(d.profitPaise),
      expenses: paiseToRupees(d.expensesPaise),
    })),
    monthlySeries: Array.from(monthlyMap.values()).map((m) => ({
      label: m.label,
      revenue: paiseToRupees(m.revenuePaise),
      profit: paiseToRupees(m.profitPaise),
      expenses: paiseToRupees(m.expensesPaise),
    })),
    demoStatus: {
      hasDemoData: demoProductsCount > 0 || demoSalesCount > 0 || demoExpensesCount > 0,
      counts: {
        products: demoProductsCount,
        sales: demoSalesCount,
        expenses: demoExpensesCount,
      },
    },
  };
}
