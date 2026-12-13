import { z } from 'zod';
import {
  findProductByIdOrAlias,
  listInventory,
  paiseToRupees,
  rupeesToPaise,
} from './inventoryService.js';

export const ChatRequestSchema = z.object({
  message: z
    .string({ required_error: 'Message is required' })
    .trim()
    .min(1, 'Message cannot be empty')
    .max(1000, 'Message is too long (max 1000 characters)'),
  conversationId: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional(),
});

export const ToolArgumentSchemas = {
  get_inventory: z.object({
    search: z.string().trim().max(100).optional(),
  }),

  get_sales_summary: z.object({
    period: z.enum(['today', 'yesterday', '7days', 'month', 'year', 'all']).optional().default('today'),
  }),

  get_sales_report: z.object({
    period: z.enum(['today', 'yesterday', '7days', 'month', 'year', 'all', 'custom']).optional().default('today'),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must be YYYY-MM-DD').optional(),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'endDate must be YYYY-MM-DD').optional(),
    includeDemo: z.boolean().optional().default(false),
    paymentMethod: z.enum(['Cash', 'UPI', 'Udhaar']).optional(),
    exactAmount: z.number().positive().optional(),
  }),

  draft_sale: z.object({
    items: z
      .array(
        z.object({
          productId: z.string().trim().max(50).optional(),
          query: z.string().trim().max(100).optional(),
          quantity: z.number().int('Quantity must be a whole number').positive('Quantity must be greater than 0'),
          unitPrice: z.number().positive('Unit price must be greater than 0').optional(),
        })
      )
      .min(1, 'At least one sale item is required')
      .max(20, 'Too many items in a single sale draft'),
    customerName: z.string().trim().max(100).optional(),
    paymentMode: z.enum(['Cash', 'UPI', 'Udhaar']).optional().default('Cash'),
  }),

  draft_expense: z.object({
    title: z.string().trim().min(1, 'Expense title is required').max(120),
    amount: z.number().positive('Expense amount must be greater than 0').max(10000000),
    category: z
      .enum(['Transport', 'Utilities', 'Rent', 'Staff Salary', 'Packaging', 'Inventory Restock', 'Other'])
      .optional()
      .default('Other'),
    paymentMode: z.enum(['Cash', 'UPI', 'Bank Transfer']).optional().default('Cash'),
    notes: z.string().trim().max(250).optional(),
  }),

  suggest_reorder: z.object({
    includeHealthy: z.boolean().optional().default(false),
  }),
};

export function validateChatPayload(body) {
  return ChatRequestSchema.safeParse(body);
}

export function validateToolArguments(toolName, rawArgs) {
  const schema = ToolArgumentSchemas[toolName];
  if (!schema) {
    return {
      ok: false,
      error: `Unknown or non-whitelisted tool "${toolName}"`,
    };
  }

  const parsed = schema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    const issueSummary = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`)
      .join('; ');
    return {
      ok: false,
      error: `Invalid arguments for "${toolName}": ${issueSummary}`,
    };
  }

  return { ok: true, data: parsed.data };
}

/**
 * Deterministic currency-safe sale proposal validation and calculation.
 * Never modifies inventory; returns a preview-only draft.
 */
export function buildValidatedSaleProposal(args) {
  const availableCatalog = listInventory().map((p) => `${p.name} (${p.id})`).join(', ');
  const resolvedItems = [];
  let totalRevenuePaise = 0;
  let totalCogsPaise = 0;
  let totalQuantity = 0;

  // Track aggregated requested quantity per product ID in case the same item appears twice
  const qtyByProductId = new Map();

  for (const item of args.items) {
    const lookup = findProductByIdOrAlias({
      productId: item.productId,
      query: item.query,
    });

    if (lookup.matchType === 'none') {
      return {
        valid: false,
        reason: 'UNKNOWN_PRODUCT',
        message: `Product "${item.query || item.productId || ''}" was not found in demo inventory. Available products: ${availableCatalog}.`,
      };
    }

    if (lookup.matchType === 'ambiguous') {
      const candidateNames = lookup.candidates.map((c) => c.name).join(', ');
      return {
        valid: false,
        reason: 'AMBIGUOUS_PRODUCT',
        message: `Multiple matching products found (${candidateNames}). Please clarify which product.`,
      };
    }

    const product = lookup.product;
    const accumulatedQty = (qtyByProductId.get(product.id) || 0) + item.quantity;
    qtyByProductId.set(product.id, accumulatedQty);

    if (accumulatedQty > product.stock) {
      return {
        valid: false,
        reason: 'INSUFFICIENT_STOCK',
        product: {
          id: product.id,
          name: product.name,
          availableStock: product.stock,
          requestedQuantity: accumulatedQty,
          unit: product.unit,
        },
        message: `Requested quantity (${accumulatedQty} ${product.unit}) for ${product.name} exceeds available stock (${product.stock} ${product.unit}).`,
      };
    }

    const effectiveUnitPrice = item.unitPrice ?? product.sellingPrice;
    const unitSellingPaise = rupeesToPaise(effectiveUnitPrice);
    const unitCostPaise = rupeesToPaise(product.costPrice);
    const lineTotalPaise = item.quantity * unitSellingPaise;
    const lineCogsPaise = item.quantity * unitCostPaise;

    totalRevenuePaise += lineTotalPaise;
    totalCogsPaise += lineCogsPaise;
    totalQuantity += item.quantity;

    resolvedItems.push({
      productId: product.id,
      productName: product.name,
      displayNameHi: product.displayNameHi,
      unit: product.unit,
      unitHi: product.unitHi,
      quantity: item.quantity,
      catalogSellingPrice: product.sellingPrice,
      unitPrice: paiseToRupees(unitSellingPaise),
      isCustomPrice: unitSellingPaise !== rupeesToPaise(product.sellingPrice),
      costPrice: product.costPrice,
      lineTotal: paiseToRupees(lineTotalPaise),
      lineProfit: paiseToRupees(lineTotalPaise - lineCogsPaise),
      stockBefore: product.stock,
      stockAfterApproval: product.stock - accumulatedQty,
    });
  }

  return {
    valid: true,
    proposal: {
      type: 'sale',
      status: 'pending_confirmation',
      persisted: false,
      isDemoData: true,
      customerName: args.customerName || 'Walk-in Customer',
      paymentMode: args.paymentMode || 'Cash',
      items: resolvedItems,
      totalQuantity,
      totalAmount: paiseToRupees(totalRevenuePaise),
      cogs: paiseToRupees(totalCogsPaise),
      grossProfit: paiseToRupees(totalRevenuePaise - totalCogsPaise),
      note: 'Preview only — no database changes are made in Phase 2.',
    },
  };
}

/**
 * Deterministic currency-safe expense proposal builder.
 */
export function buildValidatedExpenseProposal(args) {
  const amountPaise = rupeesToPaise(args.amount);
  return {
    valid: true,
    proposal: {
      type: 'expense',
      status: 'pending_confirmation',
      persisted: false,
      isDemoData: true,
      title: args.title,
      category: args.category || 'Other',
      paymentMode: args.paymentMode || 'Cash',
      notes: args.notes || '',
      totalAmount: paiseToRupees(amountPaise),
      note: 'Preview only — no database changes are made in Phase 2.',
    },
  };
}
