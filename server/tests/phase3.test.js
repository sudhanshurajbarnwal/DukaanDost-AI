import assert from 'node:assert/strict';
import test from 'node:test';
import { getSupabaseConfig, verifySupabaseUser } from '../src/config/supabase.js';
import { requireAuth } from '../src/middleware/authMiddleware.js';
import {
  computeDashboardSummary,
  ExpenseCreateSchema,
  ProductCreateSchema,
  ProductUpdateSchema,
  SaleCreateSchema,
  ShopOnboardingSchema,
} from '../src/services/shopDataService.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test('Supabase config rejects placeholder URLs', () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_ANON_KEY;
  process.env.SUPABASE_URL = 'your_supabase_project_url_here';
  process.env.SUPABASE_ANON_KEY = 'your_supabase_anon_key_here';

  const cfg = getSupabaseConfig();
  assert.equal(cfg.configured, false);

  if (prevUrl !== undefined) process.env.SUPABASE_URL = prevUrl;
  else delete process.env.SUPABASE_URL;
  if (prevKey !== undefined) process.env.SUPABASE_ANON_KEY = prevKey;
  else delete process.env.SUPABASE_ANON_KEY;
});

test('requireAuth rejects missing or malformed Bearer token with 401', async () => {
  const req = { headers: {} };
  const res = createMockRes();
  let nextCalled = false;

  await requireAuth(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.code, 'UNAUTHORIZED');
});

test('verifySupabaseUser returns SUPABASE_NOT_CONFIGURED when env placeholders are present', async () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_ANON_KEY;
  process.env.SUPABASE_URL = 'your_supabase_project_url_here';
  delete process.env.SUPABASE_ANON_KEY;

  const result = await verifySupabaseUser('fake.jwt.token');
  assert.equal(result.user, null);
  assert.equal(result.error.code, 'SUPABASE_NOT_CONFIGURED');

  if (prevUrl !== undefined) process.env.SUPABASE_URL = prevUrl;
  else delete process.env.SUPABASE_URL;
  if (prevKey !== undefined) process.env.SUPABASE_ANON_KEY = prevKey;
  else delete process.env.SUPABASE_ANON_KEY;
});

test('ShopOnboardingSchema allows optional GST number and requires shop fields', () => {
  const validWithoutGst = ShopOnboardingSchema.safeParse({
    ownerName: 'Rajesh Sharma',
    shopName: 'Sharma Kirana Store',
    phone: '9876543210',
    businessType: 'Kirana / Grocery Store',
    address: '42 Rajwada Market, Indore',
  });
  assert.equal(validWithoutGst.success, true);
  assert.equal(validWithoutGst.data.seedDemo, true);

  const missingShopName = ShopOnboardingSchema.safeParse({
    ownerName: 'Rajesh Sharma',
    shopName: '',
    phone: '9876543210',
    businessType: 'Kirana',
    address: 'Indore',
  });
  assert.equal(missingShopName.success, false);
});

test('ProductCreateSchema & ProductUpdateSchema reject negative quantities and prices', () => {
  assert.equal(
    ProductCreateSchema.safeParse({
      name: 'Surf',
      quantity: -1,
      costPrice: 45,
      sellingPrice: 60,
    }).success,
    false
  );
  assert.equal(
    ProductCreateSchema.safeParse({
      name: 'Surf',
      quantity: 20,
      costPrice: -5,
      sellingPrice: 60,
    }).success,
    false
  );
  assert.equal(ProductUpdateSchema.safeParse({}).success, false);
  assert.equal(
    ProductCreateSchema.safeParse({
      name: 'Surf',
      quantity: 20,
      costPrice: 45,
      sellingPrice: 60,
    }).success,
    true
  );
});

test('SaleCreateSchema & ExpenseCreateSchema validate quantities and amounts', () => {
  const invalidSale = SaleCreateSchema.safeParse({
    paymentMethod: 'Cash',
    items: [{ productId: '550e8400-e29b-41d4-a716-446655440000', quantity: 0 }],
  });
  assert.equal(invalidSale.success, false);

  const validSale = SaleCreateSchema.safeParse({
    paymentMethod: 'UPI',
    idempotencyKey: 'sale-12345',
    items: [{ productId: '550e8400-e29b-41d4-a716-446655440000', quantity: 3 }],
  });
  assert.equal(validSale.success, true);

  assert.equal(
    ExpenseCreateSchema.safeParse({ title: 'Petrol', amount: 0 }).success,
    false
  );
  assert.equal(
    ExpenseCreateSchema.safeParse({ title: 'Petrol', amount: 100, category: 'Transport' }).success,
    true
  );
});

test('computeDashboardSummary returns zero metrics for empty shop and exact deterministic paise totals for populated shop', () => {
  const empty = computeDashboardSummary({ products: [], sales: [], expenses: [] });
  assert.equal(empty.metrics.todayBills, 0);
  assert.equal(empty.metrics.totalRevenue, 0);
  assert.equal(empty.metrics.netOperatingProfit, 0);
  assert.equal(empty.demoStatus.hasDemoData, false);

  const nowIso = new Date().toISOString();
  const populated = computeDashboardSummary({
    products: [
      { id: '1', name: 'Surf', quantity: 4, reorder_level: 5, cost_price: 45, selling_price: 60, is_demo: true },
      { id: '2', name: 'Soap', quantity: 30, reorder_level: 8, cost_price: 18, selling_price: 25, is_demo: false },
    ],
    sales: [
      { id: 's1', total_amount: 330.25, total_cost: 240.1, gross_profit: 90.15, payment_method: 'UPI', is_demo: true, created_at: nowIso },
      { id: 's2', total_amount: 100.0, total_cost: 70.0, gross_profit: 30.0, payment_method: 'Cash', is_demo: false, created_at: nowIso },
    ],
    expenses: [
      { id: 'e1', amount: 50.15, is_demo: true, created_at: nowIso },
    ],
  });

  assert.equal(populated.metrics.todayBills, 2);
  assert.equal(populated.metrics.todayRevenue, 430.25);
  assert.equal(populated.metrics.todayGrossProfit, 120.15);
  assert.equal(populated.metrics.totalExpenses, 50.15);
  assert.equal(populated.metrics.netOperatingProfit, 70);
  assert.equal(populated.metrics.lowStockCount, 1);
  assert.equal(populated.metrics.inventoryCostValue, 720);
  assert.equal(populated.demoStatus.hasDemoData, true);
  assert.deepEqual(populated.demoStatus.counts, { products: 1, sales: 1, expenses: 1 });
});
