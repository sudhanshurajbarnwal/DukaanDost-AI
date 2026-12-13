import assert from 'node:assert/strict';
import test from 'node:test';
import { executeWhitelistedTool, GEMINI_TOOL_DECLARATIONS } from '../src/services/businessTools.js';
import {
  classifyGeminiError,
  createInteraction,
  GeminiServiceError,
  getConfiguredModel,
  sanitizeErrorText,
} from '../src/services/geminiService.js';
import {
  getDeterministicSalesSummary,
  getReorderSuggestions,
  listInventory,
} from '../src/services/inventoryService.js';

test('Inventory module contains exact 5 reference demo products with expected pricing and stock', () => {
  const products = listInventory();
  assert.equal(products.length, 5);
  assert.deepEqual(
    products.map((p) => p.name),
    ['Surf', 'Soap', 'Notebook', 'Maggi', 'Shampoo']
  );

  const expected = {
    Surf: { stock: 20, costPrice: 45, sellingPrice: 60, reorderLevel: 5 },
    Soap: { stock: 30, costPrice: 18, sellingPrice: 25, reorderLevel: 8 },
    Notebook: { stock: 25, costPrice: 25, sellingPrice: 35, reorderLevel: 5 },
    Maggi: { stock: 40, costPrice: 10, sellingPrice: 15, reorderLevel: 10 },
    Shampoo: { stock: 15, costPrice: 70, sellingPrice: 90, reorderLevel: 5 },
  };

  for (const product of products) {
    const exp = expected[product.name];
    assert.equal(product.stock, exp.stock);
    assert.equal(product.costPrice, exp.costPrice);
    assert.equal(product.sellingPrice, exp.sellingPrice);
    assert.equal(product.reorderLevel, exp.reorderLevel);
  }
});

test('Whitelisted Gemini tool declarations match exact 6 expected tools including get_sales_report', () => {
  assert.deepEqual(
    GEMINI_TOOL_DECLARATIONS.map((t) => t.name),
    ['get_sales_report', 'get_inventory', 'get_sales_summary', 'draft_sale', 'draft_expense', 'suggest_reorder']
  );
});

test('Product aliases match correctly (detergent, sabun, copy, noodles, shampoo)', () => {
  assert.equal(listInventory('detergent')[0]?.name, 'Surf');
  assert.equal(listInventory('washing powder')[0]?.name, 'Surf');
  assert.equal(listInventory('sabun')[0]?.name, 'Soap');
  assert.equal(listInventory('copy')[0]?.name, 'Notebook');
  assert.equal(listInventory('noodles')[0]?.name, 'Maggi');
  assert.equal(listInventory('shampoo')[0]?.name, 'Shampoo');
});

test('draft_sale: "5 Surf de diye" -> ₹300 total and stockAfterApproval 15', async () => {
  const res = await executeWhitelistedTool('draft_sale', {
    items: [{ query: 'surf', quantity: 5 }],
  });
  assert.equal(res.isError, undefined);
  assert.equal(res.result.valid, true);
  assert.equal(res.result.proposal.totalAmount, 300);
  assert.equal(res.result.proposal.items[0].productName, 'Surf');
  assert.equal(res.result.proposal.items[0].unitPrice, 60);
  assert.equal(res.result.proposal.items[0].stockAfterApproval, 15);
  assert.equal(res.result.proposal.persisted, false);
});

test('draft_sale: "3 sabun 25 ke" -> matches Soap alias and ₹75 total', async () => {
  const res = await executeWhitelistedTool('draft_sale', {
    items: [{ query: 'sabun', quantity: 3, unitPrice: 25 }],
  });
  assert.equal(res.result.valid, true);
  assert.equal(res.result.proposal.items[0].productName, 'Soap');
  assert.equal(res.result.proposal.totalAmount, 75);
  assert.equal(res.result.proposal.items[0].isCustomPrice, false);
});

test('draft_sale: custom selling price is flagged and calculated deterministically', async () => {
  const res = await executeWhitelistedTool('draft_sale', {
    items: [{ query: 'sabun', quantity: 3, unitPrice: 22 }],
  });
  assert.equal(res.result.valid, true);
  assert.equal(res.result.proposal.items[0].isCustomPrice, true);
  assert.equal(res.result.proposal.items[0].catalogSellingPrice, 25);
  assert.equal(res.result.proposal.totalAmount, 66);
});

test('draft_sale: "2 notebook de diye" -> Notebook, ₹35 each, ₹70 total', async () => {
  const res = await executeWhitelistedTool('draft_sale', {
    items: [{ query: 'notebook', quantity: 2 }],
  });
  assert.equal(res.result.valid, true);
  assert.equal(res.result.proposal.items[0].productName, 'Notebook');
  assert.equal(res.result.proposal.items[0].unitPrice, 35);
  assert.equal(res.result.proposal.totalAmount, 70);
});

test('draft_sale: "2 Maggi aur de do" -> matches Maggi and ₹30 total', async () => {
  const res = await executeWhitelistedTool('draft_sale', {
    items: [{ query: 'maggi', quantity: 2 }],
  });
  assert.equal(res.result.valid, true);
  assert.equal(res.result.proposal.items[0].productName, 'Maggi');
  assert.equal(res.result.proposal.totalAmount, 30);
});

test('draft_sale: multi-item "3 soap aur 2 Maggi" -> ₹105 total', async () => {
  const res = await executeWhitelistedTool('draft_sale', {
    items: [
      { query: 'soap', quantity: 3 },
      { query: 'maggi', quantity: 2 },
    ],
  });
  assert.equal(res.result.valid, true);
  assert.equal(res.result.proposal.totalAmount, 105);
  assert.equal(res.result.proposal.totalQuantity, 5);
});

test('draft_sale: unknown product is rejected without inventing a product', async () => {
  const res = await executeWhitelistedTool('draft_sale', {
    items: [{ query: 'cheeni', quantity: 2 }],
  });
  assert.equal(res.isError, true);
  assert.equal(res.result.reason, 'UNKNOWN_PRODUCT');
});

test('draft_sale: missing, zero, negative, or decimal quantity is rejected by Zod', async () => {
  for (const badQty of [undefined, 0, -2, 1.5]) {
    const res = await executeWhitelistedTool('draft_sale', {
      items: [{ query: 'surf', ...(badQty !== undefined ? { quantity: badQty } : {}) }],
    });
    assert.equal(res.isError, true);
    assert.match(res.result.error, /Invalid arguments/i);
  }
});

test('draft_sale: "500 Surf de diye" (> available stock 20) is rejected', async () => {
  const res = await executeWhitelistedTool('draft_sale', {
    items: [{ query: 'surf', quantity: 500 }],
  });
  assert.equal(res.isError, true);
  assert.equal(res.result.reason, 'INSUFFICIENT_STOCK');
  assert.equal(res.result.product.availableStock, 20);
});

test('draft_expense: "100 rupaye petrol laga" -> valid expense preview of ₹100', async () => {
  const res = await executeWhitelistedTool('draft_expense', {
    title: 'Petrol',
    amount: 100,
    category: 'Transport',
  });
  assert.equal(res.result.valid, true);
  assert.equal(res.result.proposal.type, 'expense');
  assert.equal(res.result.proposal.totalAmount, 100);
  assert.equal(res.result.proposal.persisted, false);
});

test('suggest_reorder without shop context rejects cleanly instead of leaking demo inventory', async () => {
  const res = await executeWhitelistedTool('suggest_reorder', { includeHealthy: true });
  assert.equal(res.isError, true);
  assert.match(res.result.error, /Authenticated shop context is required/i);
});

test('suggest_reorder helper reports 0 items below threshold on static reference list', () => {
  const reorder = getReorderSuggestions({ includeHealthy: true });
  assert.equal(reorder.lowStockCount, 0);
  assert.equal(reorder.nearestToReorder[0].name, 'Shampoo');
  assert.equal(reorder.allProducts.length, 5);
});

test('Unknown tool name is rejected', async () => {
  const res = await executeWhitelistedTool('delete_all_data', {});
  assert.equal(res.isError, true);
  assert.match(res.result.error, /not whitelisted/i);
});

test('Deterministic reference summary calculates exact paise totals without modifying stock', () => {
  const summary = getDeterministicSalesSummary();
  assert.equal(summary.isDemoData, true);
  assert.equal(summary.metrics.revenue, 875);
  assert.equal(summary.metrics.cogs, 639);
  assert.equal(summary.metrics.grossProfit, 236);
  assert.equal(summary.metrics.operatingExpenses, 200);
  assert.equal(summary.metrics.netOperatingProfit, 36);

  const surf = listInventory('surf')[0];
  assert.equal(surf.stock, 20);
});

test('Missing GEMINI_API_KEY throws clear MISSING_API_KEY configuration error', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await assert.rejects(
      () => createInteraction({ input: 'hello' }),
      (err) => err instanceof GeminiServiceError && err.code === 'MISSING_API_KEY'
    );
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('Model configuration reads GEMINI_MODEL dynamically with gemini-3.8-flash fallback', () => {
  const prevModel = process.env.GEMINI_MODEL;
  delete process.env.GEMINI_MODEL;
  assert.equal(getConfiguredModel(), 'gemini-3.8-flash');
  process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';
  assert.equal(getConfiguredModel(), 'gemini-3.5-flash-lite');
  if (prevModel !== undefined) process.env.GEMINI_MODEL = prevModel;
  else delete process.env.GEMINI_MODEL;
});

test('Gemini error classification handles timeout, invalid key, rate limit, model unavailable, 503, and key redaction', () => {
  const timeoutErr = classifyGeminiError({ name: 'AbortError', message: 'The operation was aborted' }, 'gemini-3.8-flash');
  assert.equal(timeoutErr.code, 'GEMINI_TIMEOUT');
  assert.equal(timeoutErr.statusCode, 504);

  const authErr = classifyGeminiError({ status: 401, message: 'API key not valid' }, 'gemini-3.8-flash');
  assert.equal(authErr.code, 'INVALID_API_KEY');
  assert.equal(authErr.statusCode, 401);

  const rateErr = classifyGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED quota exceeded' }, 'gemini-3.8-flash');
  assert.equal(rateErr.code, 'GEMINI_RATE_LIMIT');
  assert.equal(rateErr.statusCode, 429);

  const highDemandErr = classifyGeminiError(
    { status: 503, message: 'This model is currently experiencing high demand' },
    'gemini-3.8-flash'
  );
  assert.equal(highDemandErr.code, 'MODEL_UNAVAILABLE');
  assert.equal(highDemandErr.statusCode, 503);

  const modelErr = classifyGeminiError({ status: 404, message: 'Model not found' }, 'gemini-3.8-flash');
  assert.equal(modelErr.code, 'MODEL_UNAVAILABLE');
  assert.equal(modelErr.statusCode, 400);

  const redacted = sanitizeErrorText('Failed with AIzaSyDummySecretKey1234567890ABCD and AQ.DummyToken1234567890');
  assert.equal(redacted.includes('AIzaSyDummySecretKey'), false);
  assert.equal(redacted.includes('AQ.DummyToken'), false);
});
