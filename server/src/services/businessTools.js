import { paiseToRupees, rupeesToPaise } from './inventoryService.js';
import { fetchShopSalesReport } from './salesReportService.js';
import {
  buildValidatedExpenseProposal,
  buildValidatedSaleProposal,
  validateToolArguments,
} from './validationService.js';

/**
 * Tool declarations formatted for Gemini Interactions API (`type: 'function'`).
 */
export const GEMINI_TOOL_DECLARATIONS = [
  {
    type: 'function',
    name: 'get_sales_report',
    description:
      'Fetch real authenticated shop sales report from Supabase PostgreSQL using Asia/Kolkata calendar dates. Use this for ALL questions about sales, revenue, profit, orders/customers, top-selling products, payment breakdown (Cash/UPI/Udhaar), period comparisons, or exact-amount sale lookups.',
    parameters: {
      type: 'object',
      properties: {
        period: {
          type: 'string',
          enum: ['today', 'yesterday', '7days', 'month', 'year', 'all', 'custom'],
          description:
            'Requested period: "today" (aaj), "yesterday" (kal), "7days" (last 7 days / this week), "month" (is mahine / this month), "year" (is saal / this year), "all" (total / all-time), or "custom" when startDate/endDate are specified.',
        },
        startDate: {
          type: 'string',
          description: 'Optional start date in YYYY-MM-DD (Asia/Kolkata).',
        },
        endDate: {
          type: 'string',
          description: 'Optional end date in YYYY-MM-DD (Asia/Kolkata).',
        },
        includeDemo: {
          type: 'boolean',
          description:
            'Keep false by default so DEMO records are excluded from real sales totals. Set true ONLY if the shopkeeper explicitly asks to include demo data.',
        },
        paymentMethod: {
          type: 'string',
          enum: ['Cash', 'UPI', 'Udhaar'],
          description: 'Optional payment method filter if asked specifically.',
        },
        exactAmount: {
          type: 'number',
          description: 'Optional exact invoice amount in INR to check if such a sale occurred (e.g. 500).',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'get_inventory',
    description:
      'Retrieve authenticated shop inventory products from Supabase, including stock quantities, cost prices, selling prices, and reorder levels.',
    parameters: {
      type: 'object',
      properties: {
        search: {
          type: 'string',
          description: 'Optional product name or SKU search filter.',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'get_sales_summary',
    description:
      'Retrieve real sales summary from Supabase for the requested period (alias of get_sales_report).',
    parameters: {
      type: 'object',
      properties: {
        period: {
          type: 'string',
          enum: ['today', 'yesterday', '7days', 'month', 'year', 'all'],
          description: 'Summary period (default: "today").',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'draft_sale',
    description:
      'Validate and prepare a non-persisted sale preview proposal using deterministic JavaScript pricing and stock checks. Only call when both product and positive integer quantity are known and the user clearly intends to record a new sale.',
    parameters: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          description: 'List of line items to sell.',
          items: {
            type: 'object',
            properties: {
              productId: {
                type: 'string',
                description: 'Inventory product ID if known.',
              },
              query: {
                type: 'string',
                description: 'Product name or alias mentioned by user.',
              },
              quantity: {
                type: 'integer',
                description: 'Positive whole-number quantity being sold.',
              },
              unitPrice: {
                type: 'number',
                description: 'Optional unit selling price in INR if explicitly specified.',
              },
            },
            required: ['quantity'],
          },
        },
        customerName: {
          type: 'string',
          description: 'Optional customer name if mentioned.',
        },
        paymentMode: {
          type: 'string',
          enum: ['Cash', 'UPI', 'Udhaar'],
          description: 'Payment mode if mentioned (defaults to Cash).',
        },
      },
      required: ['items'],
    },
  },
  {
    type: 'function',
    name: 'draft_expense',
    description:
      'Validate and prepare a non-persisted business expense preview proposal.',
    parameters: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'Short description of the expense.',
        },
        amount: {
          type: 'number',
          description: 'Expense amount in INR (> 0).',
        },
        category: {
          type: 'string',
          enum: [
            'Transport',
            'Utilities',
            'Rent',
            'Staff Salary',
            'Packaging',
            'Inventory Restock',
            'Other',
          ],
          description: 'Expense category.',
        },
        paymentMode: {
          type: 'string',
          enum: ['Cash', 'UPI', 'Bank Transfer'],
          description: 'Payment mode (defaults to Cash).',
        },
        notes: {
          type: 'string',
          description: 'Optional note.',
        },
      },
      required: ['title', 'amount'],
    },
  },
  {
    type: 'function',
    name: 'suggest_reorder',
    description:
      'Identify products in the shop inventory that are at or below their reorder level.',
    parameters: {
      type: 'object',
      properties: {
        includeHealthy: {
          type: 'boolean',
          description: 'Include products above reorder level for comparison.',
        },
      },
    },
  },
];

async function loadShopProducts(supabase, shopId, search = '') {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, category, sku, quantity, cost_price, selling_price, reorder_level, unit, is_demo')
    .eq('shop_id', shopId)
    .order('name');

  if (error) {
    throw new Error(error.message || 'Failed to fetch shop inventory from Supabase.');
  }

  const q = String(search || '').trim().toLowerCase();
  const rows = (data || []).map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    sku: p.sku,
    stock: Number(p.quantity),
    costPrice: Number(p.cost_price),
    sellingPrice: Number(p.selling_price),
    reorderLevel: Number(p.reorder_level),
    unit: p.unit,
    isDemo: Boolean(p.is_demo),
    isLowStock: Number(p.quantity) <= Number(p.reorder_level),
  }));

  return q
    ? rows.filter((p) => `${p.name} ${p.category} ${p.sku || ''}`.toLowerCase().includes(q))
    : rows;
}

function buildDbSaleProposal(args, shopProducts) {
  const availableCatalog = shopProducts.map((p) => p.name).join(', ') || 'None';
  const resolvedItems = [];
  let totalRevenuePaise = 0;
  let totalCogsPaise = 0;
  let totalQuantity = 0;
  const qtyByProductId = new Map();

  for (const item of args.items) {
    const q = String(item.query || '').trim().toLowerCase();
    let matches = [];
    if (item.productId) {
      matches = shopProducts.filter((p) => p.id === item.productId);
    }
    if (matches.length === 0 && q) {
      const exact = shopProducts.filter((p) => p.name.toLowerCase() === q);
      matches = exact.length > 0 ? exact : shopProducts.filter((p) => p.name.toLowerCase().includes(q) || q.includes(p.name.toLowerCase()));
    }

    if (matches.length === 0) {
      return {
        valid: false,
        reason: 'UNKNOWN_PRODUCT',
        message: `Product "${item.query || item.productId || ''}" was not found in your shop inventory. Available products: ${availableCatalog}.`,
      };
    }

    if (matches.length > 1) {
      return {
        valid: false,
        reason: 'AMBIGUOUS_PRODUCT',
        message: `Multiple matching products found (${matches.map((m) => m.name).join(', ')}). Please clarify which one.`,
      };
    }

    const product = matches[0];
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
      displayNameHi: product.name,
      unit: product.unit,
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
      customerName: args.customerName || 'Walk-in Customer',
      paymentMode: args.paymentMode || 'Cash',
      items: resolvedItems,
      totalQuantity,
      totalAmount: paiseToRupees(totalRevenuePaise),
      cogs: paiseToRupees(totalCogsPaise),
      grossProfit: paiseToRupees(totalRevenuePaise - totalCogsPaise),
      note: 'Preview only — confirm in Sales page or future Phase 4 commit.',
    },
  };
}

const WHITELISTED_TOOL_HANDLERS = {
  async get_sales_report(args, context) {
    if (!context?.supabase || !context?.shop?.id) {
      throw new Error('Authenticated shop context is required for sales reports.');
    }

    const report = await fetchShopSalesReport(context.supabase, context.shop.id, args);
    return {
      result: report,
      meta: {
        intent: 'sales_report',
        salesReport: report,
        summary: `Fetched ${report.periodLabel} sales report (${report.totalSalesCount} orders, ₹${report.totalRevenue})`,
      },
    };
  },

  async get_sales_summary(args, context) {
    return WHITELISTED_TOOL_HANDLERS.get_sales_report({ period: args.period || 'today' }, context);
  },

  async get_inventory(args, context) {
    if (!context?.supabase || !context?.shop?.id) {
      throw new Error('Authenticated shop context is required for inventory.');
    }
    const products = await loadShopProducts(context.supabase, context.shop.id, args.search);
    return {
      result: {
        shopName: context.shop.shop_name,
        count: products.length,
        products,
      },
      meta: {
        intent: 'inventory_query',
        summary: `Checked shop inventory (${products.length} item${products.length === 1 ? '' : 's'})`,
      },
    };
  },

  async draft_sale(args, context) {
    let outcome;
    if (context?.supabase && context?.shop?.id) {
      const shopProducts = await loadShopProducts(context.supabase, context.shop.id);
      outcome = buildDbSaleProposal(args, shopProducts);
    } else {
      outcome = buildValidatedSaleProposal(args);
    }

    if (!outcome.valid) {
      return {
        isError: true,
        result: {
          valid: false,
          reason: outcome.reason,
          error: outcome.message,
          product: outcome.product || null,
        },
        meta: {
          intent: outcome.reason === 'INSUFFICIENT_STOCK' ? 'rejection' : 'clarification',
          clarification: outcome.message,
          summary: `Sale validation rejected (${outcome.reason})`,
        },
      };
    }

    return {
      result: {
        valid: true,
        proposal: outcome.proposal,
      },
      meta: {
        intent: 'sale_draft',
        proposal: outcome.proposal,
        summary: `Prepared sale preview for ₹${outcome.proposal.totalAmount}`,
      },
    };
  },

  async draft_expense(args) {
    const outcome = buildValidatedExpenseProposal(args);
    return {
      result: {
        valid: true,
        proposal: outcome.proposal,
      },
      meta: {
        intent: 'expense_draft',
        proposal: outcome.proposal,
        summary: `Prepared expense preview for ₹${outcome.proposal.totalAmount}`,
      },
    };
  },

  async suggest_reorder(args, context) {
    if (!context?.supabase || !context?.shop?.id) {
      throw new Error('Authenticated shop context is required for reorder checks.');
    }
    const products = await loadShopProducts(context.supabase, context.shop.id);
    const lowStockItems = products
      .filter((p) => p.stock <= p.reorderLevel)
      .map((p) => ({
        ...p,
        suggestedOrderQty: Math.max(p.reorderLevel * 2 - p.stock, p.reorderLevel),
      }));

    return {
      result: {
        lowStockCount: lowStockItems.length,
        lowStockItems,
        allProducts: args.includeHealthy ? products : undefined,
      },
      meta: {
        intent: 'reorder_check',
        summary: `Checked reorder levels (${lowStockItems.length} below threshold)`,
      },
    };
  },
};

export async function executeWhitelistedTool(toolName, rawArgs, context = null) {
  if (!Object.prototype.hasOwnProperty.call(WHITELISTED_TOOL_HANDLERS, toolName)) {
    return {
      isError: true,
      result: {
        error: `Tool "${toolName}" is not whitelisted and was rejected.`,
      },
      meta: {
        intent: 'general',
        summary: `Rejected unknown tool "${toolName}"`,
      },
    };
  }

  const validation = validateToolArguments(toolName, rawArgs);
  if (!validation.ok) {
    return {
      isError: true,
      result: {
        error: validation.error,
      },
      meta: {
        intent: 'clarification',
        clarification: validation.error,
        summary: `Invalid arguments for "${toolName}"`,
      },
    };
  }

  try {
    const handler = WHITELISTED_TOOL_HANDLERS[toolName];
    return await handler(validation.data, context);
  } catch (err) {
    return {
      isError: true,
      result: {
        error: err?.message || `Failed to execute tool "${toolName}".`,
      },
      meta: {
        intent: 'error',
        summary: `Database/tool error in "${toolName}"`,
      },
    };
  }
}
