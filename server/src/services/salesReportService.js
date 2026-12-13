import { z } from 'zod';
import { paiseToRupees, rupeesToPaise } from './inventoryService.js';

export const KOLKATA_TIMEZONE = 'Asia/Kolkata';

const VALID_PERIODS = ['today', 'yesterday', '7days', 'month', 'year', 'all', 'custom'];

export const SalesSummaryQuerySchema = z.object({
  period: z.enum(VALID_PERIODS).optional().default('today'),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must be YYYY-MM-DD')
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'endDate must be YYYY-MM-DD')
    .optional(),
  includeDemo: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((v) => v === true || v === 'true'),
  paymentMethod: z.enum(['Cash', 'UPI', 'Udhaar']).optional(),
  exactAmount: z.coerce.number().positive().optional(),
});

const kolkataDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: KOLKATA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function toKolkataDateString(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  return kolkataDateFormatter.format(date);
}

function addDaysToDateStr(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return utcDate.toISOString().slice(0, 10);
}

function kolkataStartOfDayIso(dateStr) {
  return new Date(`${dateStr}T00:00:00.000+05:30`).toISOString();
}

function kolkataEndOfDayIso(dateStr) {
  return new Date(`${dateStr}T23:59:59.999+05:30`).toISOString();
}

/**
 * Resolves current and previous UTC ISO bounds for a period using Asia/Kolkata calendar dates.
 */
export function resolvePeriodBounds(
  { period = 'today', startDate, endDate } = {},
  now = new Date()
) {
  const todayStr = toKolkataDateString(now);

  if (startDate || endDate) {
    const startStr = startDate || endDate;
    const endStr = endDate || startDate;
    if (startStr > endStr) {
      throw new Error('startDate cannot be after endDate.');
    }

    const spanDays =
      Math.round(
        (new Date(`${endStr}T00:00:00Z`) - new Date(`${startStr}T00:00:00Z`)) /
          (24 * 60 * 60 * 1000)
      ) + 1;
    const prevEndStr = addDaysToDateStr(startStr, -1);
    const prevStartStr = addDaysToDateStr(prevEndStr, -(spanDays - 1));

    return {
      period: 'custom',
      label: `${startStr} to ${endStr}`,
      startDateStr: startStr,
      endDateStr: endStr,
      startIso: kolkataStartOfDayIso(startStr),
      endIso: kolkataEndOfDayIso(endStr),
      previous: {
        label: `${prevStartStr} to ${prevEndStr}`,
        startIso: kolkataStartOfDayIso(prevStartStr),
        endIso: kolkataEndOfDayIso(prevEndStr),
      },
    };
  }

  switch (period) {
    case 'today': {
      const yesterdayStr = addDaysToDateStr(todayStr, -1);
      return {
        period: 'today',
        label: 'Today',
        startDateStr: todayStr,
        endDateStr: todayStr,
        startIso: kolkataStartOfDayIso(todayStr),
        endIso: kolkataEndOfDayIso(todayStr),
        previous: {
          label: 'Yesterday',
          startIso: kolkataStartOfDayIso(yesterdayStr),
          endIso: kolkataEndOfDayIso(yesterdayStr),
        },
      };
    }

    case 'yesterday': {
      const yesterdayStr = addDaysToDateStr(todayStr, -1);
      const dayBeforeStr = addDaysToDateStr(todayStr, -2);
      return {
        period: 'yesterday',
        label: 'Yesterday',
        startDateStr: yesterdayStr,
        endDateStr: yesterdayStr,
        startIso: kolkataStartOfDayIso(yesterdayStr),
        endIso: kolkataEndOfDayIso(yesterdayStr),
        previous: {
          label: 'Day Before Yesterday',
          startIso: kolkataStartOfDayIso(dayBeforeStr),
          endIso: kolkataEndOfDayIso(dayBeforeStr),
        },
      };
    }

    case '7days': {
      const startStr = addDaysToDateStr(todayStr, -6);
      const prevEndStr = addDaysToDateStr(startStr, -1);
      const prevStartStr = addDaysToDateStr(prevEndStr, -6);
      return {
        period: '7days',
        label: 'Last 7 Days',
        startDateStr: startStr,
        endDateStr: todayStr,
        startIso: kolkataStartOfDayIso(startStr),
        endIso: kolkataEndOfDayIso(todayStr),
        previous: {
          label: 'Previous 7 Days',
          startIso: kolkataStartOfDayIso(prevStartStr),
          endIso: kolkataEndOfDayIso(prevEndStr),
        },
      };
    }

    case 'month': {
      const [y, m] = todayStr.split('-').map(Number);
      const monthStartStr = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-01`;
      const prevMonthEndDate = new Date(Date.UTC(y, m - 1, 0));
      const prevMonthEndStr = prevMonthEndDate.toISOString().slice(0, 10);
      const prevMonthStartStr = `${prevMonthEndStr.slice(0, 7)}-01`;
      return {
        period: 'month',
        label: 'This Month',
        startDateStr: monthStartStr,
        endDateStr: todayStr,
        startIso: kolkataStartOfDayIso(monthStartStr),
        endIso: kolkataEndOfDayIso(todayStr),
        previous: {
          label: 'Previous Month',
          startIso: kolkataStartOfDayIso(prevMonthStartStr),
          endIso: kolkataEndOfDayIso(prevMonthEndStr),
        },
      };
    }

    case 'year': {
      const yearStr = todayStr.slice(0, 4);
      const prevYearStr = String(Number(yearStr) - 1).padStart(4, '0');
      const yearStartStr = `${yearStr}-01-01`;
      return {
        period: 'year',
        label: 'This Year',
        startDateStr: yearStartStr,
        endDateStr: todayStr,
        startIso: kolkataStartOfDayIso(yearStartStr),
        endIso: kolkataEndOfDayIso(todayStr),
        previous: {
          label: 'Previous Year',
          startIso: kolkataStartOfDayIso(`${prevYearStr}-01-01`),
          endIso: kolkataEndOfDayIso(`${prevYearStr}-12-31`),
        },
      };
    }

    case 'all':
    default:
      return {
        period: 'all',
        label: 'All Time',
        startDateStr: null,
        endDateStr: null,
        startIso: null,
        endIso: null,
        previous: null,
      };
  }
}

/**
 * Deterministic sales aggregation in integer paise (Asia/Kolkata day buckets).
 */
export function aggregateSalesReport(
  salesRows = [],
  { bounds, previousRows = [], includeDemo = false, exactAmount = null, excludedDemoCount = 0 } = {}
) {
  let totalRevenuePaise = 0;
  let totalCostPaise = 0;
  let totalGrossProfitPaise = 0;
  let totalItemsSold = 0;

  const paymentBuckets = {
    Cash: { amountPaise: 0, count: 0 },
    UPI: { amountPaise: 0, count: 0 },
    Udhaar: { amountPaise: 0, count: 0 },
  };

  const dailyMap = new Map();
  const productMap = new Map();

  const matchingSales = [];
  const exactAmountPaise = exactAmount !== null && exactAmount !== undefined ? rupeesToPaise(exactAmount) : null;

  for (const sale of salesRows) {
    const revPaise = rupeesToPaise(sale.total_amount);
    const costPaise = rupeesToPaise(sale.total_cost);
    const profitPaise = rupeesToPaise(sale.gross_profit);

    totalRevenuePaise += revPaise;
    totalCostPaise += costPaise;
    totalGrossProfitPaise += profitPaise;

    const method = paymentBuckets[sale.payment_method] ? sale.payment_method : 'Cash';
    paymentBuckets[method].amountPaise += revPaise;
    paymentBuckets[method].count += 1;

    const kolkataDay = toKolkataDateString(sale.created_at);
    const dayEntry = dailyMap.get(kolkataDay) || {
      date: kolkataDay,
      revenuePaise: 0,
      salesCount: 0,
      grossProfitPaise: 0,
    };
    dayEntry.revenuePaise += revPaise;
    dayEntry.salesCount += 1;
    dayEntry.grossProfitPaise += profitPaise;
    dailyMap.set(kolkataDay, dayEntry);

    for (const item of sale.sale_items || []) {
      const qty = Number(item.quantity || 0);
      totalItemsSold += qty;

      const key = item.product_id || item.product_name;
      const existingProd = productMap.get(key) || {
        productId: item.product_id || null,
        productName: item.product_name,
        quantitySold: 0,
        revenuePaise: 0,
      };
      existingProd.quantitySold += qty;
      existingProd.revenuePaise += rupeesToPaise(item.line_total);
      productMap.set(key, existingProd);
    }

    if (exactAmountPaise === null || revPaise === exactAmountPaise) {
      matchingSales.push({
        id: sale.id,
        totalAmount: paiseToRupees(revPaise),
        grossProfit: paiseToRupees(profitPaise),
        paymentMethod: sale.payment_method,
        customerName: sale.customer_name || 'Walk-in Customer',
        isDemo: Boolean(sale.is_demo),
        createdAt: sale.created_at,
      });
    }
  }

  const totalSalesCount = salesRows.length;
  const avgSalePaise = totalSalesCount > 0 ? Math.round(totalRevenuePaise / totalSalesCount) : 0;

  const dailySales = Array.from(dailyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      date: d.date,
      revenue: paiseToRupees(d.revenuePaise),
      salesCount: d.salesCount,
      grossProfit: paiseToRupees(d.grossProfitPaise),
    }));

  const topSellingProducts = Array.from(productMap.values())
    .sort((a, b) => b.quantitySold - a.quantitySold || b.revenuePaise - a.revenuePaise)
    .slice(0, 5)
    .map((p) => ({
      productId: p.productId,
      productName: p.productName,
      quantitySold: p.quantitySold,
      revenue: paiseToRupees(p.revenuePaise),
    }));

  let comparison = null;
  if (bounds?.previous) {
    let prevRevenuePaise = 0;
    for (const prevSale of previousRows) {
      prevRevenuePaise += rupeesToPaise(prevSale.total_amount);
    }
    const deltaPaise = totalRevenuePaise - prevRevenuePaise;
    let changePercent = null;
    if (prevRevenuePaise > 0) {
      changePercent = Math.round((deltaPaise / prevRevenuePaise) * 10000) / 100;
    }

    comparison = {
      previousPeriodLabel: bounds.previous.label,
      previousRevenue: paiseToRupees(prevRevenuePaise),
      previousSalesCount: previousRows.length,
      revenueDelta: paiseToRupees(deltaPaise),
      revenueChangePercent: changePercent,
      direction:
        prevRevenuePaise === 0
          ? totalRevenuePaise > 0
            ? 'no_baseline'
            : 'flat'
          : deltaPaise > 0
            ? 'up'
            : deltaPaise < 0
              ? 'down'
              : 'flat',
    };
  }

  return {
    timezone: KOLKATA_TIMEZONE,
    period: bounds?.period || 'all',
    periodLabel: bounds?.label || 'All Time',
    startDate: bounds?.startDateStr || null,
    endDate: bounds?.endDateStr || null,
    includeDemo: Boolean(includeDemo),
    excludedDemoCount,
    hasRealSales: totalSalesCount > 0,
    totalRevenue: paiseToRupees(totalRevenuePaise),
    totalSalesCount,
    totalItemsSold,
    averageSaleValue: paiseToRupees(avgSalePaise),
    totalCost: paiseToRupees(totalCostPaise),
    grossProfit: paiseToRupees(totalGrossProfitPaise),
    paymentBreakdown: {
      Cash: { amount: paiseToRupees(paymentBuckets.Cash.amountPaise), count: paymentBuckets.Cash.count },
      UPI: { amount: paiseToRupees(paymentBuckets.UPI.amountPaise), count: paymentBuckets.UPI.count },
      Udhaar: { amount: paiseToRupees(paymentBuckets.Udhaar.amountPaise), count: paymentBuckets.Udhaar.count },
    },
    dailySales,
    topSellingProducts,
    comparison,
    matchingSales: matchingSales.slice(0, 15),
    salesPageFilter: {
      period: bounds?.period || 'all',
      ...(bounds?.startDateStr ? { startDate: bounds.startDateStr } : {}),
      ...(bounds?.endDateStr ? { endDate: bounds.endDateStr } : {}),
      includeDemo: Boolean(includeDemo),
    },
  };
}

/**
 * Fetches live authenticated sales + sale_items from Supabase for `shopId` and computes report.
 */
export async function fetchShopSalesReport(supabase, shopId, rawParams = {}) {
  const parsed = SalesSummaryQuerySchema.safeParse(rawParams);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Invalid sales summary parameters.');
  }

  const { period, startDate, endDate, includeDemo, paymentMethod, exactAmount } = parsed.data;
  const bounds = resolvePeriodBounds({ period, startDate, endDate });

  let currentQuery = supabase
    .from('sales')
    .select('id, total_amount, total_cost, gross_profit, payment_method, customer_name, is_demo, created_at, sale_items(id, product_id, product_name, quantity, unit_price, line_total)')
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false });

  if (!includeDemo) {
    currentQuery = currentQuery.eq('is_demo', false);
  }
  if (paymentMethod) {
    currentQuery = currentQuery.eq('payment_method', paymentMethod);
  }
  if (bounds.startIso && bounds.endIso) {
    currentQuery = currentQuery.gte('created_at', bounds.startIso).lte('created_at', bounds.endIso);
  }

  let prevPromise = Promise.resolve({ data: [], error: null });
  if (bounds.previous) {
    let prevQuery = supabase
      .from('sales')
      .select('id, total_amount, is_demo, created_at')
      .eq('shop_id', shopId)
      .gte('created_at', bounds.previous.startIso)
      .lte('created_at', bounds.previous.endIso);

    if (!includeDemo) {
      prevQuery = prevQuery.eq('is_demo', false);
    }
    if (paymentMethod) {
      prevQuery = prevQuery.eq('payment_method', paymentMethod);
    }
    prevPromise = prevQuery;
  }

  let demoCountPromise = Promise.resolve({ count: 0, error: null });
  if (!includeDemo) {
    let demoQuery = supabase
      .from('sales')
      .select('id', { count: 'exact', head: true })
      .eq('shop_id', shopId)
      .eq('is_demo', true);
    if (bounds.startIso && bounds.endIso) {
      demoQuery = demoQuery.gte('created_at', bounds.startIso).lte('created_at', bounds.endIso);
    }
    demoCountPromise = demoQuery;
  }

  const [currentRes, prevRes, demoCountRes] = await Promise.all([
    currentQuery,
    prevPromise,
    demoCountPromise,
  ]);

  if (currentRes.error) {
    throw new Error(currentRes.error.message || 'Failed to query sales data from Supabase.');
  }
  if (prevRes.error) {
    throw new Error(prevRes.error.message || 'Failed to query previous period comparison.');
  }

  return aggregateSalesReport(currentRes.data || [], {
    bounds,
    previousRows: prevRes.data || [],
    includeDemo,
    exactAmount,
    excludedDemoCount: demoCountRes.count || 0,
  });
}
