import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  IndianRupee,
  Loader2,
  Percent,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import { useLanguage } from '../context/LanguageContext';
import { fetchDashboardSummary } from '../lib/api';
import { formatCurrency, formatPercent } from '../lib/format';

export default function ReportsPage() {
  const { t } = useLanguage();
  const outletCtx = useOutletContext() || {};
  const dataVersion = outletCtx.dataVersion || 0;

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchDashboardSummary();
      setSummary(data);
    } catch (err) {
      setErrorMsg(err?.message || t('रिपोर्ट डेटा लोड नहीं हो सका।', 'Failed to load reports.'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadReports();
  }, [loadReports, dataVersion]);

  const metrics = summary?.metrics || {
    totalRevenue: 0,
    grossProfit: 0,
    totalExpenses: 0,
    netOperatingProfit: 0,
  };
  const monthlyChartData = summary?.monthlySeries || [];
  const weeklyChartData = summary?.weeklySeries || [];

  return (
    <div>
      <PageHeader
        title={t('व्यापार रिपोर्ट और विश्लेषण', 'Reports & Summaries')}
        subtitle={t(
          'मासिक व साप्ताहिक बिक्री, रेवेन्यू, खर्च और मुनाफे का सारांश',
          'Weekly and monthly sales charts with deterministic revenue and profit summaries'
        )}
      />

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={loadReports}
            className="rounded-md border border-red-300 bg-white px-3 py-1 font-medium text-red-700"
          >
            {t('पुनः प्रयास', 'Retry')}
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-600">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
          <span>{t('रिपोर्ट लोड हो रही है...', 'Loading reports...')}</span>
        </div>
      ) : (
        <>
          {/* Summary KPIs */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title={t('कुल रेवेन्यू', 'Total Revenue')}
              value={formatCurrency(metrics.totalRevenue)}
              helper={t('सभी दर्ज बिक्री का योग', 'Sum of recorded sales')}
              icon={IndianRupee}
              tone="teal"
            />
            <StatCard
              title={t('कुल ग्रॉस मुनाफा', 'Gross Profit')}
              value={formatCurrency(metrics.grossProfit)}
              helper={t('रेवेन्यू − लागत (COGS)', 'Revenue minus COGS')}
              icon={TrendingUp}
              tone="green"
            />
            <StatCard
              title={t('शुद्ध मुनाफा (Net Profit)', 'Net Operating Profit')}
              value={formatCurrency(metrics.netOperatingProfit)}
              helper={`${t('कुल खर्च:', 'Expenses:')} ${formatCurrency(metrics.totalExpenses)}`}
              icon={BarChart3}
              tone={metrics.netOperatingProfit >= 0 ? 'green' : 'amber'}
            />
            <StatCard
              title={t('औसत मुनाफा मार्जिन', 'Gross Margin')}
              value={formatPercent(metrics.grossProfit, metrics.totalRevenue)}
              helper={t('कुल रेवेन्यू के प्रतिशत में', 'Gross profit / revenue ratio')}
              icon={Percent}
              tone="default"
            />
          </section>

          {/* Charts */}
          <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  {t('मासिक रेवेन्यू बनाम मुनाफा', 'Monthly Revenue vs Profit')}
                </h2>
                <p className="text-xs text-slate-500">
                  {t('पिछले 6 महीनों का प्रदर्शन (₹)', 'Performance over the last 6 months (₹)')}
                </p>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyChartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" interval={0} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatCurrency(value),
                        name === 'revenue' ? t('रेवेन्यू', 'Revenue') : t('मुनाफा', 'Profit'),
                      ]}
                      contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }}
                    />
                    <Legend
                      formatter={(value) =>
                        value === 'revenue' ? t('रेवेन्यू', 'Revenue') : t('मुनाफा', 'Profit')
                      }
                    />
                    <Bar dataKey="revenue" fill="#0f766e" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="profit" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  {t('साप्ताहिक दैनिक बिक्री', 'Daily Sales Breakdown')}
                </h2>
                <p className="text-xs text-slate-500">
                  {t('पिछले 7 दिनों की बिक्री और मुनाफा (₹)', 'Last 7 days sales and gross profit (₹)')}
                </p>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyChartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" interval={0} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatCurrency(value),
                        name === 'sales' ? t('बिक्री', 'Sales') : t('मुनाफा', 'Profit'),
                      ]}
                      contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }}
                    />
                    <Legend
                      formatter={(value) =>
                        value === 'sales' ? t('बिक्री', 'Sales') : t('मुनाफा', 'Profit')
                      }
                    />
                    <Bar dataKey="sales" fill="#0284c7" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="profit" fill="#059669" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Monthly Summary Table */}
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              {t('मासिक रेवेन्यू व मुनाफा तालिका', 'Monthly Revenue & Profit Summary')}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="pb-2.5 pr-4">{t('महीना', 'Month')}</th>
                    <th className="pb-2.5 pr-4 text-right">{t('रेवेन्यू', 'Revenue')}</th>
                    <th className="pb-2.5 pr-4 text-right">{t('खर्च', 'Expenses')}</th>
                    <th className="pb-2.5 pr-4 text-right">{t('ग्रॉस मुनाफा', 'Gross Profit')}</th>
                    <th className="pb-2.5 text-right">{t('मार्जिन %', 'Margin %')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthlyChartData.map((row) => (
                    <tr key={row.label} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 font-medium text-slate-900">{row.label}</td>
                      <td className="py-3 pr-4 text-right font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(row.revenue)}
                      </td>
                      <td className="py-3 pr-4 text-right text-slate-600 tabular-nums">
                        {formatCurrency(row.expenses)}
                      </td>
                      <td className="py-3 pr-4 text-right font-semibold text-emerald-700 tabular-nums">
                        {formatCurrency(row.profit)}
                      </td>
                      <td className="py-3 text-right text-slate-700 tabular-nums">
                        {formatPercent(row.profit, row.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
