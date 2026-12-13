import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  IndianRupee,
  Loader2,
  Package,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { useLanguage } from '../context/LanguageContext';
import { fetchDashboardSummary } from '../lib/api';
import { formatCurrency, formatNumber } from '../lib/format';

export default function DashboardPage() {
  const { t } = useLanguage();
  const outletCtx = useOutletContext() || {};
  const dataVersion = outletCtx.dataVersion || 0;

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchDashboardSummary();
      setSummary(data);
    } catch (err) {
      setErrorMsg(err?.message || t('डैशबोर्ड डेटा लोड नहीं हो सका।', 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary, dataVersion]);

  const metrics = summary?.metrics || {
    todayBills: 0,
    todayRevenue: 0,
    todayGrossProfit: 0,
    totalProducts: 0,
    lowStockCount: 0,
  };
  const lowStockProducts = summary?.lowStockProducts || [];
  const recentTransactions = summary?.recentTransactions || [];
  const chartData = summary?.weeklySeries || [];

  return (
    <div>
      <PageHeader
        title={t('व्यापार डैशबोर्ड', 'Business Dashboard')}
        subtitle={t(
          'आज की बिक्री, मुनाफा, स्टॉक और हाल के लेनदेन का लाइव सारांश',
          "Live summary of today's sales, profit, inventory, and recent transactions"
        )}
        rightSlot={
          <Link
            to="/assistant"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 sm:text-sm"
          >
            <span>{t('AI सहायक खोलें', 'Open AI Assistant')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
      />

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={loadSummary}
            className="rounded-md border border-red-300 bg-white px-3 py-1 font-medium text-red-700 hover:bg-red-100"
          >
            {t('पुनः प्रयास करें', 'Retry')}
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-600">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
          <span>{t('डैशबोर्ड लोड हो रहा है...', 'Loading dashboard...')}</span>
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title={t('आज की बिक्री (बिल)', "Today's Sales")}
              value={`${formatNumber(metrics.todayBills)} ${t('बिल', 'bills')}`}
              helper={t('आज के दर्ज ऑर्डर', 'Orders recorded today')}
              icon={ShoppingBag}
              tone="teal"
            />
            <StatCard
              title={t('आज का रेवेन्यू', "Today's Revenue")}
              value={formatCurrency(metrics.todayRevenue)}
              helper={t('UPI, नकद और उधार सहित', 'Includes UPI, Cash & Udhaar')}
              icon={IndianRupee}
              tone="green"
            />
            <StatCard
              title={t('आज का ग्रॉस मुनाफा', "Today's Gross Profit")}
              value={formatCurrency(metrics.todayGrossProfit)}
              helper={t('लागत घटाकर मार्जिन', 'Revenue minus cost of goods')}
              icon={TrendingUp}
              tone="green"
            />
            <StatCard
              title={t('कुल प्रोडक्ट्स', 'Total Products')}
              value={formatNumber(metrics.totalProducts)}
              helper={`${metrics.lowStockCount} ${t('आइटम कम स्टॉक में', 'items low on stock')}`}
              icon={Package}
              tone={metrics.lowStockCount > 0 ? 'amber' : 'default'}
            />
          </section>

          {/* Sales Chart + Low Stock Alerts */}
          <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {t('पिछले 7 दिनों की बिक्री', '7-Day Sales Overview')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {t('दैनिक बिक्री बनाम ग्रॉस मुनाफा (₹)', 'Daily revenue vs gross profit (₹)')}
                  </p>
                </div>
                <Link to="/reports" className="text-xs font-medium text-teal-700 hover:text-teal-800">
                  {t('पूरी रिपोर्ट देखें →', 'View Reports →')}
                </Link>
              </div>

              <div className="h-64 w-full sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatCurrency(value),
                        name === 'sales' ? t('बिक्री', 'Sales') : t('मुनाफा', 'Profit'),
                      ]}
                      contentStyle={{
                        borderRadius: '8px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      stroke="#0f766e"
                      strokeWidth={2}
                      fill="#ccfbf1"
                      fillOpacity={0.6}
                    />
                    <Area
                      type="monotone"
                      dataKey="profit"
                      stroke="#059669"
                      strokeWidth={2}
                      fill="#d1fae5"
                      fillOpacity={0.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Low Stock Alerts */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">
                    {t('कम स्टॉक अलर्ट', 'Low-Stock Alerts')}
                  </h2>
                </div>
                <Link to="/inventory" className="text-xs font-medium text-teal-700 hover:text-teal-800">
                  {t('स्टॉक देखें →', 'Manage →')}
                </Link>
              </div>

              {lowStockProducts.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  {metrics.totalProducts === 0
                    ? t('अभी कोई प्रोडक्ट नहीं है। इन्वेंटरी से नया सामान जोड़ें।', 'No products yet. Add items from Inventory.')
                    : t('सभी प्रोडक्ट्स पर्याप्त स्टॉक में हैं।', 'All products are above reorder level.')}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {lowStockProducts.map((product) => {
                    const isOut = Number(product.quantity) === 0;
                    return (
                      <li
                        key={product.id}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-medium text-slate-900">{product.name}</p>
                            {product.is_demo && <StatusBadge variant="info">DEMO</StatusBadge>}
                          </div>
                          <p className="text-xs text-slate-500">
                            {t('न्यूनतम आवश्यक:', 'Min required:')} {product.reorder_level} {product.unit}
                          </p>
                        </div>
                        <StatusBadge variant={isOut ? 'danger' : 'warning'}>
                          {isOut
                            ? t('स्टॉक समाप्त', 'Out of stock')
                            : `${product.quantity} ${product.unit}`}
                        </StatusBadge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          {/* Recent Transactions */}
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {t('हाल के लेनदेन', 'Recent Transactions')}
                </h2>
                <p className="text-xs text-slate-500">
                  {t('ताज़ा बिक्री और उधार प्रविष्टियाँ', 'Latest recorded sales and credit entries')}
                </p>
              </div>
              <Link to="/sales" className="text-xs font-medium text-teal-700 hover:text-teal-800">
                {t('सभी बिक्री देखें →', 'All Sales →')}
              </Link>
            </div>

            {recentTransactions.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-slate-500">
                  {t('अभी कोई बिक्री दर्ज नहीं है।', 'No sales recorded yet.')}
                </p>
                <Link
                  to="/sales"
                  className="mt-3 inline-flex items-center rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  {t('पहली बिक्री दर्ज करें', 'Record your first sale')}
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="pb-2.5 pr-4">{t('ग्राहक / बिल', 'Customer / Bill')}</th>
                      <th className="pb-2.5 pr-4">{t('समय', 'Date')}</th>
                      <th className="pb-2.5 pr-4">{t('भुगतान', 'Payment')}</th>
                      <th className="pb-2.5 text-right">{t('राशि', 'Amount')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentTransactions.map((sale) => {
                      const badgeVariant =
                        sale.payment_method === 'UPI'
                          ? 'info'
                          : sale.payment_method === 'Cash'
                            ? 'success'
                            : 'warning';
                      return (
                        <tr key={sale.id} className="hover:bg-slate-50">
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-slate-800">
                                {sale.customer_name || t('नकद ग्राहक', 'Walk-in Customer')}
                              </span>
                              {sale.is_demo && <StatusBadge variant="info">DEMO</StatusBadge>}
                            </div>
                            <p className="text-xs text-slate-500">
                              {(sale.sale_items || []).length} {t('आइटम', 'items')}
                            </p>
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600">
                            {new Date(sale.created_at).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-3 pr-4">
                            <StatusBadge variant={badgeVariant}>{sale.payment_method}</StatusBadge>
                          </td>
                          <td className="py-3 text-right font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(sale.total_amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
