import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const API_BASE = `http://localhost:${Number(process.env.PORT) || 5001}`;
const SUPABASE_URL = process.env.SUPABASE_URL?.trim() || '';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY?.trim() || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';

const isLiveReady =
  SUPABASE_URL.startsWith('https://') &&
  !SUPABASE_URL.includes('your_supabase') &&
  Boolean(SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes('your_supabase')) &&
  Boolean(
    SUPABASE_SERVICE_ROLE_KEY &&
      !SUPABASE_SERVICE_ROLE_KEY.includes('your_supabase') &&
      !SUPABASE_SERVICE_ROLE_KEY.startsWith('sb_publishable_')
  );

async function apiFetch(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

test(
  'Live Supabase Phase 3 E2E: onboarding, demo seeding, CRUD, atomic sales, idempotency, clear/reset demo, and two-user RLS isolation',
  { skip: !isLiveReady ? 'Live Supabase credentials not configured' : false },
  async () => {
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const suffix = Date.now().toString(36);
    const emailA = `qa.shop.a.${suffix}@example.com`;
    const emailB = `qa.shop.b.${suffix}@example.com`;
    const password = `DukaanTest#${suffix}`;

    let userAId = null;
    let userBId = null;

    try {
      // 1. Create two confirmed shopkeeper users
      const createA = await admin.auth.admin.createUser({
        email: emailA,
        password,
        email_confirm: true,
        user_metadata: { full_name: 'Owner Alpha' },
      });
      assert.equal(createA.error, null, createA.error?.message);
      userAId = createA.data.user.id;

      const createB = await admin.auth.admin.createUser({
        email: emailB,
        password,
        email_confirm: true,
        user_metadata: { full_name: 'Owner Beta' },
      });
      assert.equal(createB.error, null, createB.error?.message);
      userBId = createB.data.user.id;

      // 2. Log in User A and User B via Supabase Auth (real JWT tokens)
      const loginA = await anonClient.auth.signInWithPassword({ email: emailA, password });
      assert.equal(loginA.error, null, loginA.error?.message);
      const tokenA = loginA.data.session.access_token;

      const loginB = await anonClient.auth.signInWithPassword({ email: emailB, password });
      assert.equal(loginB.error, null, loginB.error?.message);
      const tokenB = loginB.data.session.access_token;

      // Verify profile auto-created and shop is initially null
      const preShopA = await apiFetch('/api/shop/me', { token: tokenA });
      assert.equal(preShopA.status, 200);
      assert.equal(preShopA.json.shop, null);
      assert.equal(preShopA.json.profile.full_name, 'Owner Alpha');

      // 3. Shop Onboarding + Demo Seeding for User A (GST optional)
      const onboardA = await apiFetch('/api/shop', {
        method: 'POST',
        token: tokenA,
        body: {
          ownerName: 'Owner Alpha',
          shopName: 'Alpha Kirana Store',
          phone: '9876543210',
          businessType: 'Kirana / Grocery Store',
          address: '101 Main Market, Indore',
          seedDemo: true,
        },
      });
      assert.equal(onboardA.status, 201);
      assert.equal(onboardA.json.seedResult.seeded, true);
      assert.equal(onboardA.json.seedResult.products_inserted, 5);
      const shopAId = onboardA.json.shop.id;

      // Duplicate onboarding retry must NOT duplicate demo products
      const retryOnboardA = await apiFetch('/api/shop', {
        method: 'POST',
        token: tokenA,
        body: {
          ownerName: 'Owner Alpha',
          shopName: 'Alpha Kirana Store',
          phone: '9876543210',
          businessType: 'Kirana / Grocery Store',
          address: '101 Main Market, Indore',
          seedDemo: true,
        },
      });
      assert.equal(retryOnboardA.status, 200);
      assert.equal(retryOnboardA.json.seedResult.seeded, false);
      assert.equal(retryOnboardA.json.seedResult.reason, 'already_seeded');

      // Verify exact 5 demo products, 3 demo sales, 2 demo expenses for User A
      const prodA = await apiFetch('/api/products', { token: tokenA });
      assert.equal(prodA.status, 200);
      assert.equal(prodA.json.products.length, 5);
      assert.ok(prodA.json.products.every((p) => p.is_demo === true));
      const surfA = prodA.json.products.find((p) => p.name === 'Surf');
      assert.equal(surfA.quantity, 20);
      assert.equal(Number(surfA.cost_price), 45);
      assert.equal(Number(surfA.selling_price), 60);
      assert.equal(surfA.reorder_level, 5);

      const salesA = await apiFetch('/api/sales', { token: tokenA });
      assert.equal(salesA.status, 200);
      assert.equal(salesA.json.sales.length, 3);
      assert.ok(salesA.json.sales.every((s) => s.is_demo === true && s.customer_name.startsWith('[DEMO]')));

      const expA = await apiFetch('/api/expenses', { token: tokenA });
      assert.equal(expA.status, 200);
      assert.equal(expA.json.expenses.length, 2);
      assert.ok(expA.json.expenses.every((e) => e.is_demo === true && e.title.startsWith('[DEMO]')));

      // 4. Onboard User B WITHOUT demo data (clean empty shop)
      const onboardB = await apiFetch('/api/shop', {
        method: 'POST',
        token: tokenB,
        body: {
          ownerName: 'Owner Beta',
          shopName: 'Beta General Store',
          phone: '9123456789',
          businessType: 'General Store',
          address: '22MG Road, Bhopal',
          gstNumber: '23ABCDE1234F1Z5',
          seedDemo: false,
        },
      });
      assert.equal(onboardB.status, 201);

      // Verify User B starts empty and sees ZERO rows from User A
      const prodBEmpty = await apiFetch('/api/products', { token: tokenB });
      assert.equal(prodBEmpty.status, 200);
      assert.equal(prodBEmpty.json.products.length, 0);

      // Direct RLS check: User B querying User A's shop_id via Supabase client gets 0 rows
      const clientB = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${tokenB}` } },
      });
      const rlsProducts = await clientB.from('products').select('*').eq('shop_id', shopAId);
      assert.equal(rlsProducts.error, null);
      assert.equal(rlsProducts.data.length, 0);

      // Cross-shop write protection via API & RPC
      const crossUpdate = await apiFetch(`/api/products/${surfA.id}`, {
        method: 'PUT',
        token: tokenB,
        body: { sellingPrice: 999 },
      });
      assert.equal(crossUpdate.status, 404);

      const crossRpc = await clientB.rpc('record_sale_atomic', {
        p_shop_id: shopAId,
        p_payment_method: 'Cash',
        p_items: [{ product_id: surfA.id, quantity: 1 }],
      });
      assert.ok(crossRpc.error);
      assert.match(crossRpc.error.message, /FORBIDDEN/i);

      // 5. Inventory CRUD for User B
      const createProd = await apiFetch('/api/products', {
        method: 'POST',
        token: tokenB,
        body: {
          name: 'Atta 5kg',
          category: 'Grains',
          quantity: 10,
          costPrice: 200,
          sellingPrice: 240,
          reorderLevel: 3,
          unit: 'pack',
        },
      });
      assert.equal(createProd.status, 201);
      const attaId = createProd.json.product.id;

      const updateProd = await apiFetch(`/api/products/${attaId}`, {
        method: 'PUT',
        token: tokenB,
        body: { sellingPrice: 250, quantity: 12 },
      });
      assert.equal(updateProd.status, 200);
      assert.equal(updateProd.json.product.name, 'Atta 5kg');
      assert.equal(updateProd.json.product.category, 'Grains');
      assert.equal(updateProd.json.product.quantity, 12);
      assert.equal(Number(updateProd.json.product.selling_price), 250);

      const tempProd = await apiFetch('/api/products', {
        method: 'POST',
        token: tokenB,
        body: { name: 'Temp Item', quantity: 1, costPrice: 10, sellingPrice: 15 },
      });
      assert.equal(tempProd.status, 201);
      const delTemp = await apiFetch(`/api/products/${tempProd.json.product.id}`, {
        method: 'DELETE',
        token: tokenB,
      });
      assert.equal(delTemp.status, 200);
      assert.equal(delTemp.json.deleted, true);

      // 6. Atomic Sale Recording, Stock Deduction, Idempotency & Insufficient Stock Rollback
      const idemKey = `sale-qa-${suffix}`;
      const sale1 = await apiFetch('/api/sales', {
        method: 'POST',
        token: tokenB,
        body: {
          paymentMethod: 'UPI',
          customerName: 'Sita Devi',
          idempotencyKey: idemKey,
          items: [{ productId: attaId, quantity: 2 }],
        },
      });
      assert.equal(sale1.status, 201);
      assert.equal(sale1.json.duplicate, false);
      assert.equal(Number(sale1.json.sale.total_amount), 500);
      assert.equal(Number(sale1.json.sale.total_cost), 400);
      assert.equal(Number(sale1.json.sale.gross_profit), 100);

      // Duplicate sale prevention
      const saleDup = await apiFetch('/api/sales', {
        method: 'POST',
        token: tokenB,
        body: {
          paymentMethod: 'UPI',
          customerName: 'Sita Devi',
          idempotencyKey: idemKey,
          items: [{ productId: attaId, quantity: 2 }],
        },
      });
      assert.equal(saleDup.status, 200);
      assert.equal(saleDup.json.duplicate, true);

      // Insufficient stock rejection & rollback
      const saleOver = await apiFetch('/api/sales', {
        method: 'POST',
        token: tokenB,
        body: {
          paymentMethod: 'Cash',
          items: [{ productId: attaId, quantity: 500 }],
        },
      });
      assert.equal(saleOver.status, 400);
      assert.match(saleOver.json.error, /INSUFFICIENT_STOCK/);

      // Stock must be 12 - 2 = 10 (neither duplicate nor failed sale altered stock)
      const prodBAfterSale = await apiFetch('/api/products', { token: tokenB });
      const attaAfter = prodBAfterSale.json.products.find((p) => p.id === attaId);
      assert.equal(attaAfter.quantity, 10);

      // 7. Expense Creation & Dashboard Summary for User B
      const expB = await apiFetch('/api/expenses', {
        method: 'POST',
        token: tokenB,
        body: { title: 'Petrol', category: 'Transport', amount: 60, paymentMethod: 'Cash' },
      });
      assert.equal(expB.status, 201);

      const summaryB = await apiFetch('/api/dashboard/summary', { token: tokenB });
      assert.equal(summaryB.status, 200);
      assert.equal(summaryB.json.metrics.todayBills, 1);
      assert.equal(summaryB.json.metrics.todayRevenue, 500);
      assert.equal(summaryB.json.metrics.todayGrossProfit, 100);
      assert.equal(summaryB.json.metrics.totalExpenses, 60);
      assert.equal(summaryB.json.metrics.netOperatingProfit, 40);
      assert.equal(summaryB.json.demoStatus.hasDemoData, false);

      // 8. Clear Demo Data & Prevent Auto Re-Seed + Explicit Reset Demo Data for User A
      const clearA = await apiFetch('/api/shop/demo', { method: 'DELETE', token: tokenA });
      assert.equal(clearA.status, 200);
      assert.equal(clearA.json.result.cleared, true);
      assert.equal(clearA.json.result.deleted_products, 5);
      assert.equal(clearA.json.result.deleted_sales, 3);
      assert.equal(clearA.json.result.deleted_expenses, 2);

      // Retry onboarding must NOT automatically re-seed after clearing
      const retryAfterClear = await apiFetch('/api/shop', {
        method: 'POST',
        token: tokenA,
        body: {
          ownerName: 'Owner Alpha',
          shopName: 'Alpha Kirana Store',
          phone: '9876543210',
          businessType: 'Kirana / Grocery Store',
          address: '101 Main Market, Indore',
          seedDemo: true,
        },
      });
      assert.equal(retryAfterClear.json.seedResult.seeded, false);
      assert.equal(retryAfterClear.json.seedResult.reason, 'demo_previously_cleared');

      // Explicit Reset Demo Data restores the 5 demo products, 3 sales, 2 expenses
      const resetA = await apiFetch('/api/shop/demo/reset', { method: 'POST', token: tokenA });
      assert.equal(resetA.status, 200);
      assert.equal(resetA.json.result.seeded, true);
      assert.equal(resetA.json.result.products_inserted, 5);
    } finally {
      if (userAId) await admin.auth.admin.deleteUser(userAId).catch(() => {});
      if (userBId) await admin.auth.admin.deleteUser(userBId).catch(() => {});
    }
  }
);
