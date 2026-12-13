import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CreditCard,
  IndianRupee,
  Loader2,
  Plus,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { useLanguage } from '../context/LanguageContext';
import { fetchProducts, fetchSales, recordSale } from '../lib/api';
import { formatCurrency, formatNumber } from '../lib/format';

function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `sale-${crypto.randomUUID()}`;
  }
  return `sale-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const PERIOD_FILTERS = [
  { id: 'all', labelHi: 'सभी', labelEn: 'All Time' },
  { id: 'today', labelHi: 'आज', labelEn: 'Today' },
  { id: 'yesterday', labelHi: 'कल', labelEn: 'Yesterday' },
  { id: '7days', labelHi: '7 दिन', labelEn: '7 Days' },
  { id: 'month', labelHi: 'यह महीना', labelEn: 'This Month' },
  { id: 'year', labelHi: 'यह साल', labelEn: 'This Year' },
];

export default function SalesPage() {
  const { t } = useLanguage();
  const outletCtx = useOutletContext() || {};
  const dataVersion = outletCtx.dataVersion || 0;
  const [searchParams, setSearchParams] = useSearchParams();

  const periodParam = searchParams.get('period') || 'all';
  const startDateParam = searchParams.get('startDate') || '';
  const endDateParam = searchParams.get('endDate') || '';
  const includeDemoParam = searchParams.get('includeDemo');
  const includeDemo = includeDemoParam === null ? true : includeDemoParam === 'true';

  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [paymentFilter, setPaymentFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSaleId, setSelectedSaleId] = useState(null);

  // Record Sale Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [lineItems, setLineItems] = useState([{ productId: '', quantity: '1' }]);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [salesRes, prodRes] = await Promise.all([
        fetchSales({
          period: periodParam,
          startDate: startDateParam || undefined,
          endDate: endDateParam || undefined,
          includeDemo,
        }),
        fetchProducts(),
      ]);
      const loadedSales = salesRes.sales || [];
      setSales(loadedSales);
      setProducts(prodRes.products || []);
      setSelectedSaleId((prev) =>
        loadedSales.some((s) => s.id === prev) ? prev : loadedSales[0]?.id || null
      );
    } catch (err) {
      setErrorMsg(err?.message || t('बिक्री इतिहास लोड नहीं हो सका।', 'Failed to load sales.'));
    } finally {
      setLoading(false);
    }
  }, [endDateParam, includeDemo, periodParam, startDateParam, t]);

  const setPeriodFilter = (nextPeriod) => {
    const next = new URLSearchParams(searchParams);
    if (nextPeriod === 'all') {
      next.delete('period');
    } else {
      next.set('period', nextPeriod);
    }
    next.delete('startDate');
    next.delete('endDate');
    setSearchParams(next);
  };

  const toggleIncludeDemo = () => {
    const next = new URLSearchParams(searchParams);
    next.set('includeDemo', String(!includeDemo));
    setSearchParams(next);
  };

  useEffect(() => {
    loadData();
  }, [loadData, dataVersion]);

  const overallStats = useMemo(() => {
    return sales.reduce(
      (acc, sale) => {
        const rev = Number(sale.total_amount || 0);
        const profit = Number(sale.gross_profit || 0);
        acc.revenue += rev;
        acc.profit += profit;
        if (sale.payment_method === 'Udhaar') acc.credit += rev;
        return acc;
      },
      { revenue: 0, profit: 0, credit: 0 }
    );
  }, [sales]);

  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      const matchesMode = paymentFilter === 'All' || sale.payment_method === paymentFilter;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return matchesMode;
      const haystack = `${sale.id} ${sale.customer_name || ''}`.toLowerCase();
      return matchesMode && haystack.includes(q);
    });
  }, [sales, paymentFilter, searchQuery]);

  const selectedSale =
    filteredSales.find((sale) => sale.id === selectedSaleId) || filteredSales[0] || null;

  const openSaleModal = () => {
    const firstAvailable = products.find((p) => Number(p.quantity) > 0) || products[0];
    setCustomerName('');
    setPaymentMethod('Cash');
    setLineItems([{ productId: firstAvailable?.id || '', quantity: '1' }]);
    setIdempotencyKey(createIdempotencyKey());
    setFormError('');
    setModalOpen(true);
  };

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const estimatedTotal = useMemo(() => {
    return lineItems.reduce((sum, item) => {
      const prod = productMap.get(item.productId);
      const qty = Number(item.quantity) || 0;
      return sum + (prod ? qty * Number(prod.selling_price) : 0);
    }, 0);
  }, [lineItems, productMap]);

  const handleRecordSale = async (e) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');

    const preparedItems = lineItems
      .filter((item) => item.productId)
      .map((item) => ({
        productId: item.productId,
        quantity: Number(item.quantity),
      }));

    if (preparedItems.length === 0) {
      setFormError(t('कृपया कम से कम एक प्रोडक्ट चुनें।', 'Please select at least one product.'));
      return;
    }

    setSaving(true);
    try {
      const res = await recordSale({
        paymentMethod,
        customerName: customerName.trim() || null,
        idempotencyKey,
        items: preparedItems,
      });

      setModalOpen(false);
      setSuccessMsg(
        res.duplicate
          ? t('यह बिल पहले से दर्ज है (डुप्लिकेट रोका गया)।', 'Duplicate submission prevented; existing invoice returned.')
          : t('बिक्री सफलतापूर्वक दर्ज हुई और स्टॉक अपडेट हो गया।', 'Sale recorded and inventory updated.')
      );
      await loadData();
      if (res.sale?.sale_id) {
        setSelectedSaleId(res.sale.sale_id);
      }
    } catch (err) {
      setFormError(err?.message || t('बिक्री दर्ज नहीं हो सकी।', 'Failed to record sale.'));
    } finally {
      setSaving(false);
    }
  };

  const getPaymentBadge = (mode) => {
    if (mode === 'UPI') return 'info';
    if (mode === 'Cash') return 'success';
    return 'warning';
  };

  return (
    <div>
      <PageHeader
        title={t('बिक्री और बिल इतिहास', 'Sales History')}
        subtitle={t(
          'सभी बिल, भुगतान के तरीके और प्रत्येक लेनदेन का विस्तृत विवरण',
          'Recorded sales ledger with atomic stock deduction and itemized details'
        )}
        rightSlot={
          <button
            type="button"
            disabled={products.length === 0}
            onClick={openSaleModal}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t('नई बिक्री दर्ज करें', 'Record Sale')}</span>
          </button>
        }
      />

      {errorMsg && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={loadData} className="font-semibold underline">
            {t('पुनः प्रयास', 'Retry')}
          </button>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900"
        >
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg('')}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Sales Summary */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title={t('कुल बिक्री (रिकॉर्ड)', 'Total Recorded Sales')}
          value={formatCurrency(overallStats.revenue)}
          helper={`${formatNumber(sales.length)} ${t('बिल', 'invoices')}`}
          icon={IndianRupee}
          tone="teal"
        />
        <StatCard
          title={t('कुल ग्रॉस मुनाफा', 'Total Gross Profit')}
          value={formatCurrency(overallStats.profit)}
          helper={t('सभी बिक्री से अर्जित मार्जिन', 'Margin across listed invoices')}
          icon={Receipt}
          tone="green"
        />
        <StatCard
          title={t('बकाया उधार', 'Pending Udhaar (Credit)')}
          value={formatCurrency(overallStats.credit)}
          helper={t('ग्राहक खाते में दर्ज', 'Recorded on customer credit')}
          icon={CreditCard}
          tone="amber"
        />
      </section>

      {/* Main Split: History + Transaction Details */}
      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-7">
          {/* Period Filter Bar (synchronized with AI Assistant) */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex flex-wrap gap-1.5">
              {PERIOD_FILTERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriodFilter(p.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    periodParam === p.id && !startDateParam
                      ? 'bg-teal-700 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {t(p.labelHi, p.labelEn)}
                </button>
              ))}
              {startDateParam && (
                <span className="inline-flex items-center rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800 ring-1 ring-teal-200">
                  {startDateParam} → {endDateParam || startDateParam}
                </span>
              )}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={includeDemo}
                onChange={toggleIncludeDemo}
                className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>{t('DEMO शामिल करें', 'Include DEMO')}</span>
            </label>
          </div>

          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('ग्राहक या बिल ID खोजें...', 'Search customer or invoice ID...')}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['All', 'UPI', 'Cash', 'Udhaar'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPaymentFilter(mode)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    paymentFilter === mode
                      ? 'bg-teal-700 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {mode === 'All' ? t('सभी', 'All') : mode}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 text-sm text-slate-600">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
              <span>{t('बिक्री लोड हो रही है...', 'Loading sales...')}</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredSales.map((sale) => {
                const isSelected = selectedSale?.id === sale.id;
                const itemCount = (sale.sale_items || []).reduce((s, i) => s + Number(i.quantity || 0), 0);
                return (
                  <button
                    key={sale.id}
                    type="button"
                    onClick={() => setSelectedSaleId(sale.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-3 text-left transition-colors ${
                      isSelected ? 'bg-teal-50/80 ring-1 ring-teal-200' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {sale.customer_name || t('नकद ग्राहक', 'Walk-in Customer')}
                        </span>
                        <StatusBadge variant={getPaymentBadge(sale.payment_method)}>
                          {sale.payment_method}
                        </StatusBadge>
                        {sale.is_demo && <StatusBadge variant="info">DEMO</StatusBadge>}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {new Date(sale.created_at).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        • {itemCount} {t('आइटम', 'items')}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatCurrency(sale.total_amount)}
                      </p>
                      <p className="text-[11px] text-emerald-700 tabular-nums">
                        +{formatCurrency(sale.gross_profit)} {t('लाभ', 'profit')}
                      </p>
                    </div>
                  </button>
                );
              })}

              {filteredSales.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-500">
                  {t('कोई बिक्री रिकॉर्ड नहीं मिला।', 'No sales transactions found.')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Transaction Details */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5">
          <div className="mb-4 border-b border-slate-100 pb-3.5">
            <h2 className="text-base font-semibold text-slate-900">
              {t('लेनदेन का विवरण', 'Transaction Details')}
            </h2>
            <p className="text-xs text-slate-500">
              {t(
                'विस्तार देखने के लिए बाईं ओर किसी बिल को चुनें',
                'Select a sale to inspect itemized pricing and profit'
              )}
            </p>
          </div>

          {selectedSale ? (
            <div>
              <div className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {selectedSale.customer_name || t('नकद ग्राहक', 'Walk-in Customer')}
                    </p>
                    {selectedSale.is_demo && <StatusBadge variant="info">DEMO</StatusBadge>}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {new Date(selectedSale.created_at).toLocaleString('en-IN')}
                  </p>
                </div>
                <StatusBadge variant={getPaymentBadge(selectedSale.payment_method)}>
                  {selectedSale.payment_method}
                </StatusBadge>
              </div>

              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('खरीदे गए आइटम', 'Items Sold')}
                </p>
                <ul className="divide-y divide-slate-100">
                  {(selectedSale.sale_items || []).map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800">{item.product_name}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {item.quantity} × {formatCurrency(item.unit_price)}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(item.line_total)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <dl className="mt-4 space-y-2 border-t border-slate-200 pt-3 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <dt>{t('कुल लागत', 'Cost of Goods')}</dt>
                  <dd className="tabular-nums">{formatCurrency(selectedSale.total_cost)}</dd>
                </div>
                <div className="flex items-center justify-between text-emerald-700">
                  <dt>{t('अनुमानित मुनाफा', 'Gross Profit')}</dt>
                  <dd className="font-medium tabular-nums">
                    +{formatCurrency(selectedSale.gross_profit)}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-base font-bold text-slate-900">
                  <dt>{t('कुल बिल राशि', 'Invoice Total')}</dt>
                  <dd className="tabular-nums">{formatCurrency(selectedSale.total_amount)}</dd>
                </div>
              </dl>
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">
              {t('कोई लेनदेन चयनित नहीं है।', 'No transaction selected.')}
            </p>
          )}
        </div>
      </section>

      {/* Record Sale Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-semibold text-slate-900">
                {t('नई बिक्री दर्ज करें', 'Record New Sale')}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
                {formError}
              </div>
            )}

            <form onSubmit={handleRecordSale} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('ग्राहक का नाम (वैकल्पिक)', 'Customer Name (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={t('जैसे: सुनीता वर्मा', 'Walk-in Customer')}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('भुगतान का तरीका', 'Payment Method')}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Udhaar">Udhaar</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">{t('आइटम चुनें', 'Items')}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setLineItems((prev) => [
                        ...prev,
                        { productId: products[0]?.id || '', quantity: '1' },
                      ])
                    }
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    + {t('एक और आइटम जोड़ें', 'Add Item')}
                  </button>
                </div>

                <div className="space-y-2">
                  {lineItems.map((line, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        value={line.productId}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, productId: e.target.value } : row))
                          )
                        }
                        className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-sm focus:border-teal-600 focus:outline-none"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.quantity} {p.unit} left • ₹{p.selling_price})
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={line.quantity}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, quantity: e.target.value } : row))
                          )
                        }
                        className="h-9 w-20 rounded-lg border border-slate-200 px-2.5 text-sm focus:border-teal-600 focus:outline-none"
                      />

                      {lineItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setLineItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900">
                <span>{t('अनुमानित कुल', 'Estimated Total')}</span>
                <span className="tabular-nums">{formatCurrency(estimatedTotal)}</span>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {t('रद्द करें', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  <span>{t('बिक्री सेव करें', 'Save Sale')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
