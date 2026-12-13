import { ArrowRight, Award, IndianRupee, Package, ShoppingBag, TrendingUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrency, formatNumber } from '../lib/format';

export default function SalesSummaryCard({ report }) {
  const { t } = useLanguage();
  const navigate = useNavigate();

  if (!report) return null;

  const handleViewDetails = () => {
    const filter = report.salesPageFilter || {};
    const qs = new URLSearchParams();
    if (filter.period) qs.set('period', filter.period);
    if (filter.startDate) qs.set('startDate', filter.startDate);
    if (filter.endDate) qs.set('endDate', filter.endDate);
    if (filter.includeDemo !== undefined) qs.set('includeDemo', String(filter.includeDemo));
    navigate(`/sales${qs.toString() ? `?${qs.toString()}` : ''}`);
  };

  const topProducts = report.topSellingProducts || [];
  const payment = report.paymentBreakdown || {};

  return (
    <div className="mt-3 rounded-xl border border-teal-200 bg-white p-3.5 text-slate-900 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div>
          <p className="text-xs font-semibold text-teal-800">
            {report.periodLabel} • {t('बिक्री रिपोर्ट', 'Sales Summary')}
          </p>
          <p className="text-[11px] text-slate-500">
            {report.startDate && report.endDate
              ? `${report.startDate} → ${report.endDate} (${report.timezone || 'Asia/Kolkata'})`
              : report.timezone || 'Asia/Kolkata'}
          </p>
        </div>
        <StatusBadge variant={report.includeDemo ? 'info' : 'success'}>
          {report.includeDemo
            ? t('DEMO सहित', 'Includes DEMO')
            : t('लाइव डेटा', 'Real Sales Only')}
        </StatusBadge>
      </div>

      {report.totalSalesCount === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          <p className="font-medium text-slate-800">
            {t(
              'इस अवधि के लिए कोई वास्तविक बिक्री रिकॉर्ड नहीं मिला।',
              'No sales records found for this period.'
            )}
          </p>
          {report.excludedDemoCount > 0 && (
            <p className="mt-1 text-[11px] text-slate-500">
              {t(
                `नोट: इस अवधि में ${report.excludedDemoCount} सैंपल DEMO बिक्री अलग रखी गई हैं।`,
                `Note: ${report.excludedDemoCount} sample DEMO sale(s) were excluded from real totals.`
              )}
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-2.5">
              <p className="flex items-center gap-1 text-[11px] text-slate-500">
                <IndianRupee className="h-3 w-3 text-teal-700" aria-hidden="true" />
                {t('रेवेन्यू', 'Revenue')}
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
                {formatCurrency(report.totalRevenue)}
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 p-2.5">
              <p className="flex items-center gap-1 text-[11px] text-slate-500">
                <ShoppingBag className="h-3 w-3 text-teal-700" aria-hidden="true" />
                {t('कुल बिल', 'Orders')}
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
                {formatNumber(report.totalSalesCount)}
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 p-2.5">
              <p className="flex items-center gap-1 text-[11px] text-slate-500">
                <TrendingUp className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                {t('ग्रॉस मुनाफा', 'Gross Profit')}
              </p>
              <p className="mt-1 text-sm font-bold text-emerald-700 tabular-nums">
                {formatCurrency(report.grossProfit)}
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 p-2.5">
              <p className="flex items-center gap-1 text-[11px] text-slate-500">
                <Package className="h-3 w-3 text-teal-700" aria-hidden="true" />
                {t('बिके आइटम', 'Items Sold')}
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
                {formatNumber(report.totalItemsSold)}
              </p>
            </div>
          </div>

          {/* Payment Breakdown + Top Products */}
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5 text-xs">
              <p className="mb-1.5 font-semibold text-slate-700">
                {t('भुगतान विवरण', 'Payment Breakdown')}
              </p>
              <div className="space-y-1 text-[11px]">
                {['Cash', 'UPI', 'Udhaar'].map((mode) => (
                  <div key={mode} className="flex items-center justify-between text-slate-600">
                    <span>
                      {mode} ({payment[mode]?.count || 0})
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(payment[mode]?.amount || 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5 text-xs">
              <p className="mb-1.5 flex items-center gap-1 font-semibold text-slate-700">
                <Award className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                {t('टॉप बिकने वाले आइटम', 'Top-Selling Products')}
              </p>
              {topProducts.length === 0 ? (
                <p className="text-[11px] text-slate-500">—</p>
              ) : (
                <ul className="space-y-1 text-[11px]">
                  {topProducts.slice(0, 3).map((prod, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-2 text-slate-600">
                      <span className="truncate font-medium text-slate-800">{prod.productName}</span>
                      <span className="shrink-0 tabular-nums">
                        {prod.quantitySold} • {formatCurrency(prod.revenue)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
        <span className="text-[11px] text-slate-500 tabular-nums">
          {t('औसत बिल:', 'Avg order:')} {formatCurrency(report.averageSaleValue)}
        </span>
        <button
          type="button"
          onClick={handleViewDetails}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <span>{t('बिक्री विवरण देखें', 'View Sales Details')}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
