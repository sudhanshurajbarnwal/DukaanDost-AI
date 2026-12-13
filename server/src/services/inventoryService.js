/**
 * Centralized in-memory demo business dataset for DukaanDost AI (Phase 2).
 * Single source of truth: no database integration yet (deferred to Phase 3).
 */

export function rupeesToPaise(rupees) {
  return Math.round(Number(rupees) * 100);
}

export function paiseToRupees(paise) {
  return Math.round(paise) / 100;
}

const DEMO_PRODUCTS = [
  {
    id: 'PROD-SURF',
    name: 'Surf',
    displayNameHi: 'सर्फ़ (डिटर्जेंट)',
    unit: 'packet',
    unitHi: 'पैकेट',
    stock: 20,
    costPrice: 45,
    sellingPrice: 60,
    reorderLevel: 5,
    aliases: ['surf', 'detergent', 'washing powder', 'surf excel', 'सर्फ', 'सर्फ़', 'डिटर्जेंट', 'वाशिंग पाउडर'],
  },
  {
    id: 'PROD-SOAP',
    name: 'Soap',
    displayNameHi: 'साबुन',
    unit: 'piece',
    unitHi: 'पीस',
    stock: 30,
    costPrice: 18,
    sellingPrice: 25,
    reorderLevel: 8,
    aliases: ['sabun', 'soap', 'soaps', 'साबुन', 'सोप'],
  },
  {
    id: 'PROD-NOTEBOOK',
    name: 'Notebook',
    displayNameHi: 'कॉपी / नोटबुक',
    unit: 'piece',
    unitHi: 'पीस',
    stock: 25,
    costPrice: 25,
    sellingPrice: 35,
    reorderLevel: 5,
    aliases: ['copy', 'copies', 'notebook', 'notebooks', 'कॉपी', 'नोटबुक'],
  },
  {
    id: 'PROD-MAGGI',
    name: 'Maggi',
    displayNameHi: 'मैगी (नूडल्स)',
    unit: 'packet',
    unitHi: 'पैकेट',
    stock: 40,
    costPrice: 10,
    sellingPrice: 15,
    reorderLevel: 10,
    aliases: ['maggi', 'maggie', 'noodles', 'noodle', 'मैगी', 'नूडल्स'],
  },
  {
    id: 'PROD-SHAMPOO',
    name: 'Shampoo',
    displayNameHi: 'शैम्पू',
    unit: 'bottle',
    unitHi: 'बोतल',
    stock: 15,
    costPrice: 70,
    sellingPrice: 90,
    reorderLevel: 5,
    aliases: ['shampoo', 'shampoos', 'shampu', 'शैम्पू', 'शैंपू'],
  },
];

// Demo sales recorded earlier today (in-memory demo data; not a live shop database)
const DEMO_SALES_RECORDS = [
  {
    id: 'DEMO-SALE-01',
    timeLabel: 'Today, 09:45 AM',
    paymentMode: 'UPI',
    items: [
      { productId: 'PROD-SURF', quantity: 4, unitSellingPrice: 60 },
      { productId: 'PROD-MAGGI', quantity: 6, unitSellingPrice: 15 },
    ],
  },
  {
    id: 'DEMO-SALE-02',
    timeLabel: 'Today, 11:20 AM',
    paymentMode: 'Cash',
    items: [
      { productId: 'PROD-SOAP', quantity: 8, unitSellingPrice: 25 },
      { productId: 'PROD-NOTEBOOK', quantity: 3, unitSellingPrice: 35 },
    ],
  },
  {
    id: 'DEMO-SALE-03',
    timeLabel: 'Today, 02:15 PM',
    paymentMode: 'UPI',
    items: [
      { productId: 'PROD-SHAMPOO', quantity: 2, unitSellingPrice: 90 },
      { productId: 'PROD-MAGGI', quantity: 4, unitSellingPrice: 15 },
    ],
  },
];

// Demo operating expenses recorded today (in-memory demo data)
const DEMO_OPERATING_EXPENSES = [
  {
    id: 'DEMO-EXP-01',
    title: 'Auto delivery & transport',
    category: 'Transport',
    paymentMode: 'Cash',
    amount: 120,
    timeLabel: 'Today, 10:30 AM',
  },
  {
    id: 'DEMO-EXP-02',
    title: 'Paper carry bags',
    category: 'Packaging',
    paymentMode: 'Cash',
    amount: 80,
    timeLabel: 'Today, 01:10 PM',
  },
];

function serializeProduct(product) {
  return {
    id: product.id,
    name: product.name,
    displayNameHi: product.displayNameHi,
    unit: product.unit,
    unitHi: product.unitHi,
    stock: product.stock,
    costPrice: product.costPrice,
    sellingPrice: product.sellingPrice,
    reorderLevel: product.reorderLevel,
    isLowStock: product.stock <= product.reorderLevel,
    aliases: [...product.aliases],
  };
}

export function listInventory(search = '') {
  const q = String(search || '').trim().toLowerCase();
  const filtered = q
    ? DEMO_PRODUCTS.filter((p) => {
        const hay = [p.id, p.name, p.displayNameHi, ...p.aliases].join(' ').toLowerCase();
        return hay.includes(q);
      })
    : DEMO_PRODUCTS;

  return filtered.map(serializeProduct);
}

export function findProductByIdOrAlias({ productId, query }) {
  if (productId) {
    const exactById = DEMO_PRODUCTS.find(
      (p) => p.id.toLowerCase() === String(productId).trim().toLowerCase()
    );
    if (exactById) {
      return { matchType: 'exact', product: serializeProduct(exactById) };
    }
  }

  const normalizedQuery = String(query || productId || '')
    .trim()
    .toLowerCase();

  if (!normalizedQuery) {
    return { matchType: 'none', product: null, candidates: [] };
  }

  // 1. Exact match on name or alias
  const exactMatches = DEMO_PRODUCTS.filter((p) => {
    const candidates = [p.id, p.name, p.displayNameHi, ...p.aliases].map((s) => s.toLowerCase());
    return candidates.includes(normalizedQuery);
  });

  if (exactMatches.length === 1) {
    return { matchType: 'exact', product: serializeProduct(exactMatches[0]) };
  }

  // 2. Token/substring match across name and aliases
  const partialMatches = DEMO_PRODUCTS.filter((p) => {
    const terms = [p.name, p.displayNameHi, ...p.aliases].map((s) => s.toLowerCase());
    return terms.some(
      (term) => normalizedQuery.includes(term) || term.includes(normalizedQuery)
    );
  });

  if (partialMatches.length === 1) {
    return { matchType: 'exact', product: serializeProduct(partialMatches[0]) };
  }

  if (partialMatches.length > 1) {
    return {
      matchType: 'ambiguous',
      product: null,
      candidates: partialMatches.map(serializeProduct),
    };
  }

  return { matchType: 'none', product: null, candidates: [] };
}

export function getReorderSuggestions({ includeHealthy = false } = {}) {
  const products = listInventory();
  const lowStockItems = products
    .filter((p) => p.stock <= p.reorderLevel)
    .map((p) => ({
      ...p,
      suggestedOrderQty: Math.max(p.reorderLevel * 2 - p.stock, p.reorderLevel),
    }));

  const sortedByLowestStock = [...products].sort(
    (a, b) => a.stock - a.reorderLevel - (b.stock - b.reorderLevel)
  );

  return {
    isDemoData: true,
    lowStockCount: lowStockItems.length,
    lowStockItems,
    nearestToReorder: sortedByLowestStock.slice(0, 3).map((p) => ({
      id: p.id,
      name: p.name,
      displayNameHi: p.displayNameHi,
      stock: p.stock,
      reorderLevel: p.reorderLevel,
      bufferRemaining: p.stock - p.reorderLevel,
    })),
    allProducts: includeHealthy ? products : undefined,
  };
}

export function getDeterministicSalesSummary() {
  const productMap = new Map(DEMO_PRODUCTS.map((p) => [p.id, p]));

  let totalRevenuePaise = 0;
  let totalCogsPaise = 0;
  let totalUnitsSold = 0;
  const paymentBreakdownPaise = { Cash: 0, UPI: 0, Udhaar: 0 };

  const salesBreakdown = DEMO_SALES_RECORDS.map((sale) => {
    let saleRevenuePaise = 0;
    let saleCogsPaise = 0;
    let saleUnits = 0;

    const lineItems = sale.items.map((item) => {
      const product = productMap.get(item.productId);
      const unitSellingPaise = rupeesToPaise(
        item.unitSellingPrice ?? product?.sellingPrice ?? 0
      );
      const unitCostPaise = rupeesToPaise(product?.costPrice ?? 0);
      const lineRevenuePaise = item.quantity * unitSellingPaise;
      const lineCogsPaise = item.quantity * unitCostPaise;

      saleRevenuePaise += lineRevenuePaise;
      saleCogsPaise += lineCogsPaise;
      saleUnits += item.quantity;

      return {
        productId: item.productId,
        productName: product?.name || item.productId,
        quantity: item.quantity,
        unitPrice: paiseToRupees(unitSellingPaise),
        lineTotal: paiseToRupees(lineRevenuePaise),
      };
    });

    totalRevenuePaise += saleRevenuePaise;
    totalCogsPaise += saleCogsPaise;
    totalUnitsSold += saleUnits;
    paymentBreakdownPaise[sale.paymentMode] =
      (paymentBreakdownPaise[sale.paymentMode] || 0) + saleRevenuePaise;

    return {
      id: sale.id,
      timeLabel: sale.timeLabel,
      paymentMode: sale.paymentMode,
      revenue: paiseToRupees(saleRevenuePaise),
      cogs: paiseToRupees(saleCogsPaise),
      grossProfit: paiseToRupees(saleRevenuePaise - saleCogsPaise),
      items: lineItems,
    };
  });

  const totalOperatingExpensesPaise = DEMO_OPERATING_EXPENSES.reduce(
    (sum, exp) => sum + rupeesToPaise(exp.amount),
    0
  );

  const grossProfitPaise = totalRevenuePaise - totalCogsPaise;
  const netOperatingProfitPaise = grossProfitPaise - totalOperatingExpensesPaise;

  return {
    isDemoData: true,
    note: 'Demo business summary calculated deterministically in JavaScript (not connected to a live database).',
    metrics: {
      totalBills: DEMO_SALES_RECORDS.length,
      totalUnitsSold,
      revenue: paiseToRupees(totalRevenuePaise),
      cogs: paiseToRupees(totalCogsPaise),
      grossProfit: paiseToRupees(grossProfitPaise),
      operatingExpenses: paiseToRupees(totalOperatingExpensesPaise),
      netOperatingProfit: paiseToRupees(netOperatingProfitPaise),
      paymentBreakdown: {
        Cash: paiseToRupees(paymentBreakdownPaise.Cash),
        UPI: paiseToRupees(paymentBreakdownPaise.UPI),
        Udhaar: paiseToRupees(paymentBreakdownPaise.Udhaar),
      },
    },
    recentSales: salesBreakdown,
    recentExpenses: DEMO_OPERATING_EXPENSES.map((exp) => ({ ...exp })),
  };
}
