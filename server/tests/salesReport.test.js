import assert from 'node:assert/strict';
import test from 'node:test';
import { formatTextForSpeech, selectPreferredHindiVoice } from '../../client/src/lib/speech.js';
import { executeWhitelistedTool } from '../src/services/businessTools.js';
import {
  aggregateSalesReport,
  fetchShopSalesReport,
  KOLKATA_TIMEZONE,
  resolvePeriodBounds,
  toKolkataDateString,
} from '../src/services/salesReportService.js';

function createStubSupabase(rowsByShop = {}, { forceError = null } = {}) {
  return {
    from(table) {
      assert.equal(table, 'sales');
      const state = {
        shopId: null,
        isDemo: null,
        paymentMethod: null,
        gteIso: null,
        lteIso: null,
        headOnly: false,
      };

      const builder = {
        select(_cols, opts) {
          if (opts?.head) state.headOnly = true;
          return builder;
        },
        eq(col, val) {
          if (col === 'shop_id') state.shopId = val;
          if (col === 'is_demo') state.isDemo = val;
          if (col === 'payment_method') state.paymentMethod = val;
          return builder;
        },
        order() {
          return builder;
        },
        gte(_col, iso) {
          state.gteIso = iso;
          return builder;
        },
        lte(_col, iso) {
          state.lteIso = iso;
          return builder;
        },
        then(resolve) {
          if (forceError) {
            return resolve({ data: null, count: null, error: forceError });
          }

          const allRows = rowsByShop[state.shopId] || [];
          const filtered = allRows.filter((row) => {
            if (state.isDemo !== null && Boolean(row.is_demo) !== state.isDemo) return false;
            if (state.paymentMethod && row.payment_method !== state.paymentMethod) return false;
            if (state.gteIso && row.created_at < state.gteIso) return false;
            if (state.lteIso && row.created_at > state.lteIso) return false;
            return true;
          });

          if (state.headOnly) {
            return resolve({ data: null, count: filtered.length, error: null });
          }
          return resolve({ data: filtered, error: null });
        },
      };

      return builder;
    },
  };
}

test('Asia/Kolkata calendar date resolves correctly across UTC midnight', () => {
  // 2026-04-10T18:45:00Z is 2026-04-11 00:15:00 IST
  const utcInstant = new Date('2026-04-10T18:45:00.000Z');
  assert.equal(toKolkataDateString(utcInstant), '2026-04-11');

  const todayBounds = resolvePeriodBounds({ period: 'today' }, utcInstant);
  assert.equal(todayBounds.startDateStr, '2026-04-11');
  assert.equal(todayBounds.endDateStr, '2026-04-11');
  assert.equal(todayBounds.startIso, '2026-04-10T18:30:00.000Z');
  assert.equal(todayBounds.endIso, '2026-04-11T18:29:59.999Z');
});

test('resolvePeriodBounds supports yesterday, 7days, month, year, all, and custom dates', () => {
  const now = new Date('2026-04-15T06:00:00.000Z'); // 2026-04-15 11:30 IST

  const yesterday = resolvePeriodBounds({ period: 'yesterday' }, now);
  assert.equal(yesterday.startDateStr, '2026-04-14');
  assert.equal(yesterday.endDateStr, '2026-04-14');

  const sevenDays = resolvePeriodBounds({ period: '7days' }, now);
  assert.equal(sevenDays.startDateStr, '2026-04-09');
  assert.equal(sevenDays.endDateStr, '2026-04-15');

  const month = resolvePeriodBounds({ period: 'month' }, now);
  assert.equal(month.startDateStr, '2026-04-01');
  assert.equal(month.endDateStr, '2026-04-15');
  assert.equal(month.previous.label, 'Previous Month');

  const year = resolvePeriodBounds({ period: 'year' }, now);
  assert.equal(year.startDateStr, '2026-01-01');
  assert.equal(year.endDateStr, '2026-04-15');

  const all = resolvePeriodBounds({ period: 'all' }, now);
  assert.equal(all.startIso, null);
  assert.equal(all.endIso, null);
  assert.equal(all.previous, null);

  const custom = resolvePeriodBounds({ period: 'custom', startDate: '2026-04-01', endDate: '2026-04-05' }, now);
  assert.equal(custom.period, 'custom');
  assert.equal(custom.startDateStr, '2026-04-01');
  assert.equal(custom.endDateStr, '2026-04-05');

  assert.throws(
    () => resolvePeriodBounds({ startDate: '2026-04-10', endDate: '2026-04-05' }, now),
    /after endDate/
  );
});

test('aggregateSalesReport computes exact totals, payment breakdown, top products, and comparison', () => {
  const bounds = resolvePeriodBounds({ period: '7days' }, new Date('2026-04-15T06:00:00.000Z'));
  const salesRows = [
    {
      id: 's1',
      total_amount: 300.5,
      total_cost: 225,
      gross_profit: 75.5,
      payment_method: 'UPI',
      customer_name: 'Ramesh',
      is_demo: false,
      created_at: '2026-04-15T04:00:00.000Z',
      sale_items: [
        { id: 'i1', product_id: 'p1', product_name: 'Surf', quantity: 5, line_total: 300.5 },
      ],
    },
    {
      id: 's2',
      total_amount: 199.5,
      total_cost: 120,
      gross_profit: 79.5,
      payment_method: 'Cash',
      customer_name: 'Walk-in Customer',
      is_demo: false,
      created_at: '2026-04-14T10:00:00.000Z',
      sale_items: [
        { id: 'i2', product_id: 'p2', product_name: 'Soap', quantity: 8, line_total: 199.5 },
      ],
    },
  ];
  const prevRows = [{ id: 'p_old', total_amount: 400, is_demo: false, created_at: '2026-04-05T10:00:00.000Z' }];

  const report = aggregateSalesReport(salesRows, {
    bounds,
    previousRows: prevRows,
    includeDemo: false,
    excludedDemoCount: 2,
    exactAmount: 300.5,
  });

  assert.equal(report.timezone, KOLKATA_TIMEZONE);
  assert.equal(report.hasRealSales, true);
  assert.equal(report.excludedDemoCount, 2);
  assert.equal(report.totalRevenue, 500);
  assert.equal(report.totalCost, 345);
  assert.equal(report.grossProfit, 155);
  assert.equal(report.totalSalesCount, 2);
  assert.equal(report.totalItemsSold, 13);
  assert.equal(report.averageSaleValue, 250);
  assert.equal(report.paymentBreakdown.UPI.amount, 300.5);
  assert.equal(report.paymentBreakdown.Cash.amount, 199.5);
  assert.equal(report.topSellingProducts[0].productName, 'Soap');
  assert.equal(report.topSellingProducts[0].quantitySold, 8);
  assert.equal(report.comparison.direction, 'up');
  assert.equal(report.comparison.revenueDelta, 100);
  assert.equal(report.comparison.revenueChangePercent, 25);
  assert.equal(report.matchingSales.length, 1);
  assert.equal(report.matchingSales[0].id, 's1');
});

test('fetchShopSalesReport excludes demo rows by default and enforces two-shop isolation', async () => {
  const nowIso = new Date().toISOString();
  const stub = createStubSupabase({
    'shop-a': [
      {
        id: 'a-real',
        total_amount: 500,
        total_cost: 350,
        gross_profit: 150,
        payment_method: 'Cash',
        is_demo: false,
        created_at: nowIso,
        sale_items: [{ product_id: 'p1', product_name: 'Surf', quantity: 5, line_total: 500 }],
      },
      {
        id: 'a-demo',
        total_amount: 999,
        total_cost: 500,
        gross_profit: 499,
        payment_method: 'UPI',
        is_demo: true,
        created_at: nowIso,
        sale_items: [{ product_id: 'p2', product_name: 'Maggi', quantity: 10, line_total: 999 }],
      },
    ],
    'shop-b': [
      {
        id: 'b-real',
        total_amount: 1200,
        total_cost: 800,
        gross_profit: 400,
        payment_method: 'UPI',
        is_demo: false,
        created_at: nowIso,
        sale_items: [{ product_id: 'p3', product_name: 'Shampoo', quantity: 12, line_total: 1200 }],
      },
    ],
    'shop-empty': [],
  });

  const shopAReal = await fetchShopSalesReport(stub, 'shop-a', { period: 'today' });
  assert.equal(shopAReal.totalRevenue, 500);
  assert.equal(shopAReal.totalSalesCount, 1);
  assert.equal(shopAReal.excludedDemoCount, 1);

  const shopAWithDemo = await fetchShopSalesReport(stub, 'shop-a', { period: 'today', includeDemo: true });
  assert.equal(shopAWithDemo.totalRevenue, 1499);
  assert.equal(shopAWithDemo.totalSalesCount, 2);

  const shopB = await fetchShopSalesReport(stub, 'shop-b', { period: 'today' });
  assert.equal(shopB.totalRevenue, 1200);
  assert.equal(shopB.topSellingProducts[0].productName, 'Shampoo');

  const emptyReport = await fetchShopSalesReport(stub, 'shop-empty', { period: 'all' });
  assert.equal(emptyReport.hasRealSales, false);
  assert.equal(emptyReport.totalRevenue, 0);
  assert.equal(emptyReport.totalSalesCount, 0);
});

test('fetchShopSalesReport surfaces database errors cleanly without fake zero fallback', async () => {
  const failingStub = createStubSupabase({}, { forceError: { message: 'connection refused' } });
  await assert.rejects(
    () => fetchShopSalesReport(failingStub, 'shop-a', { period: 'today' }),
    /connection refused/
  );
});

test('executeWhitelistedTool get_sales_report uses authenticated shop context and rejects unauthenticated calls', async () => {
  const unauthRes = await executeWhitelistedTool('get_sales_report', { period: 'today' }, null);
  assert.equal(unauthRes.isError, true);
  assert.match(unauthRes.result.error, /Authenticated shop context is required/i);

  const nowIso = new Date().toISOString();
  const stub = createStubSupabase({
    'shop-1': [
      {
        id: 's-live',
        total_amount: 150,
        total_cost: 100,
        gross_profit: 50,
        payment_method: 'UPI',
        is_demo: false,
        created_at: nowIso,
        sale_items: [{ product_id: 'p1', product_name: 'Maggi', quantity: 10, line_total: 150 }],
      },
    ],
  });

  const okRes = await executeWhitelistedTool(
    'get_sales_report',
    { period: 'today' },
    { supabase: stub, shop: { id: 'shop-1' } }
  );
  assert.equal(okRes.isError, undefined);
  assert.equal(okRes.result.hasRealSales, true);
  assert.equal(okRes.result.totalRevenue, 150);
  assert.equal(okRes.result.grossProfit, 50);
  assert.equal(okRes.meta.salesReport.totalRevenue, 150);
});

test('Speech formatter converts rupee amounts naturally and selects preferred Hindi voice', () => {
  const spoken = formatTextForSpeech(
    'Aaj aapki total sale **₹2,450** aur average **₹204.17** hui.\n- Top product: Surf\n```json\n{"ignored": true}\n```'
  );
  assert.equal(spoken.includes('2450 rupaye'), true);
  assert.equal(spoken.includes('204 rupaye 17 paise'), true);
  assert.equal(spoken.includes('ignored'), false);

  const voices = [
    { name: 'English US', lang: 'en-US' },
    { name: 'Hindi India', lang: 'hi-IN' },
    { name: 'English India', lang: 'en-IN' },
  ];
  assert.equal(selectPreferredHindiVoice(voices)?.lang, 'hi-IN');
  assert.equal(selectPreferredHindiVoice([]), null);
});
