import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertCircle,
  Layers,
  Loader2,
  Plus,
  ReceiptText,
  Wallet,
  X,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { useLanguage } from '../context/LanguageContext';
import { createExpense, fetchExpenses } from '../lib/api';
import { formatCurrency, formatNumber } from '../lib/format';

const EXPENSE_CATEGORIES = [
  'Transport',
  'Utilities',
  'Rent',
  'Staff Salary',
  'Packaging',
  'Inventory Restock',
  'Other',
];

export default function ExpensesPage() {
  const { t } = useLanguage();
  const outletCtx = useOutletContext() || {};
  const dataVersion = outletCtx.dataVersion || 0;

  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Add Expense Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Transport');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchExpenses();
      setExpenses(data.expenses || []);
    } catch (err) {
      setErrorMsg(err?.message || t('खर्च सूची लोड नहीं हो सकी।', 'Failed to load expenses.'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses, dataVersion]);

  const categoryTotals = useMemo(() => {
    const map = new Map();
    for (const exp of expenses) {
      const current = map.get(exp.category) || {
        category: exp.category,
        total: 0,
        count: 0,
      };
      current.total += Number(exp.amount || 0);
      current.count += 1;
      map.set(exp.category, current);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [expenses]);

  const totalExpenses = useMemo(
    () => expenses.reduce((sum, exp) => sum + Number(exp.amount || 0), 0),
    [expenses]
  );

  const filteredExpenses = useMemo(() => {
    if (selectedCategory === 'All') return expenses;
    return expenses.filter((exp) => exp.category === selectedCategory);
  }, [expenses, selectedCategory]);

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');
    setSaving(true);

    try {
      await createExpense({
        title: title.trim(),
        category,
        amount: Number(amount),
        paymentMethod,
        notes: notes.trim() || null,
      });
      setModalOpen(false);
      setTitle('');
      setAmount('');
      setNotes('');
      setSuccessMsg(t('खर्च सफलतापूर्वक दर्ज किया गया।', 'Expense recorded successfully.'));
      await loadExpenses();
    } catch (err) {
      setFormError(err?.message || t('खर्च सेव नहीं हो सका।', 'Failed to record expense.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('दुकान के खर्च', 'Expenses')}
        subtitle={t(
          'किराया, बिजली, स्टॉक खरीदारी, वेतन और अन्य खर्चों का रिकॉर्ड',
          'Track rent, utilities, transport, staff salaries, and operating expenses'
        )}
        rightSlot={
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t('नया खर्च जोड़ें', 'Add Expense')}</span>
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
          <button type="button" onClick={loadExpenses} className="font-semibold underline">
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

      {/* Expense KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title={t('कुल दर्ज खर्च', 'Total Expenses')}
          value={formatCurrency(totalExpenses)}
          helper={`${formatNumber(expenses.length)} ${t('प्रविष्टियाँ', 'entries')}`}
          icon={Wallet}
          tone="amber"
        />
        <StatCard
          title={t('खर्च श्रेणियाँ', 'Expense Categories')}
          value={formatNumber(categoryTotals.length)}
          helper={t('सक्रिय श्रेणियाँ', 'Active expense categories')}
          icon={Layers}
          tone="teal"
        />
        <StatCard
          title={t('सबसे बड़ा खर्च वर्ग', 'Highest Category')}
          value={categoryTotals[0] ? categoryTotals[0].category : '—'}
          helper={categoryTotals[0] ? formatCurrency(categoryTotals[0].total) : ''}
          icon={ReceiptText}
          tone="default"
        />
      </section>

      {/* Category Breakdown */}
      {categoryTotals.length > 0 && (
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            {t('श्रेणी के अनुसार खर्च', 'Expenses by Category')}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categoryTotals.map((cat) => (
              <button
                key={cat.category}
                type="button"
                onClick={() =>
                  setSelectedCategory((prev) => (prev === cat.category ? 'All' : cat.category))
                }
                className={`flex items-center justify-between rounded-lg border p-3.5 text-left transition-colors ${
                  selectedCategory === cat.category
                    ? 'border-teal-300 bg-teal-50/70'
                    : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/70'
                }`}
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{cat.category}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {cat.count} {t('प्रविष्टियाँ', 'entries')}
                  </p>
                </div>
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  {formatCurrency(cat.total)}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Expense History */}
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            {t('खर्च इतिहास', 'Expense History')}
          </h2>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                selectedCategory === 'All'
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {t('सभी', 'All')}
            </button>
            {categoryTotals.map((cat) => (
              <button
                key={cat.category}
                type="button"
                onClick={() => setSelectedCategory(cat.category)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                  selectedCategory === cat.category
                    ? 'bg-teal-700 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {cat.category}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-slate-600">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
            <span>{t('खर्च लोड हो रहे हैं...', 'Loading expenses...')}</span>
          </div>
        ) : filteredExpenses.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            {t('अभी कोई खर्च दर्ज नहीं है।', 'No expenses recorded yet.')}
          </p>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="pb-3 pr-4">{t('दिनांक', 'Date')}</th>
                    <th className="pb-3 pr-4">{t('विवरण', 'Description')}</th>
                    <th className="pb-3 pr-4">{t('श्रेणी', 'Category')}</th>
                    <th className="pb-3 pr-4">{t('भुगतान', 'Payment')}</th>
                    <th className="pb-3 text-right">{t('राशि', 'Amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50">
                      <td className="py-3.5 pr-4 text-xs text-slate-600">
                        {new Date(exp.created_at).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-slate-900">{exp.title}</p>
                          {exp.is_demo && <StatusBadge variant="info">DEMO</StatusBadge>}
                        </div>
                        {exp.notes && <p className="text-xs text-slate-500">{exp.notes}</p>}
                      </td>
                      <td className="py-3.5 pr-4">
                        <StatusBadge variant="neutral">{exp.category}</StatusBadge>
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-slate-600">{exp.payment_method}</td>
                      <td className="py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(exp.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile List */}
            <div className="space-y-3 md:hidden">
              {filteredExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-slate-900">{exp.title}</p>
                        {exp.is_demo && <StatusBadge variant="info">DEMO</StatusBadge>}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {new Date(exp.created_at).toLocaleDateString('en-IN')} • {exp.payment_method}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-bold text-slate-900 tabular-nums">
                      {formatCurrency(exp.amount)}
                    </p>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <StatusBadge variant="neutral">{exp.category}</StatusBadge>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Add Expense Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-semibold text-slate-900">
                {t('नया खर्च जोड़ें', 'Record New Expense')}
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

            <form onSubmit={handleSaveExpense} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {t('खर्च का विवरण *', 'Expense Title *')}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Petrol delivery / Shop rent"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('श्रेणी', 'Category')}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('राशि (₹) *', 'Amount (₹) *')}
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {t('भुगतान माध्यम', 'Payment Method')}
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-teal-600 focus:outline-none"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {t('नोट्स (वैकल्पिक)', 'Notes (Optional)')}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
                />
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
                  <span>{t('खर्च सेव करें', 'Save Expense')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
