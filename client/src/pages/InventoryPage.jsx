import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { createProduct, deleteProduct, fetchProducts, updateProduct } from '../lib/api';
import { formatCurrency, formatNumber } from '../lib/format';

const EMPTY_FORM = {
  name: '',
  category: 'General',
  sku: '',
  quantity: '0',
  costPrice: '0',
  sellingPrice: '0',
  reorderLevel: '5',
  unit: 'piece',
};

export default function InventoryPage() {
  const { t } = useLanguage();
  const { refreshShop } = useAuth();
  const outletCtx = useOutletContext() || {};
  const dataVersion = outletCtx.dataVersion || 0;

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState('all');

  // Add/Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deletingId, setDeletingId] = useState('');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchProducts();
      setProducts(data.products || []);
    } catch (err) {
      setErrorMsg(err?.message || t('इन्वेंटरी लोड नहीं हो सकी।', 'Failed to load inventory.'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts, dataVersion]);

  const summary = useMemo(() => {
    const lowStock = products.filter(
      (p) => Number(p.quantity) > 0 && Number(p.quantity) <= Number(p.reorder_level)
    ).length;
    const outOfStock = products.filter((p) => Number(p.quantity) === 0).length;
    const stockValue = products.reduce(
      (sum, p) => sum + Number(p.quantity || 0) * Number(p.cost_price || 0),
      0
    );
    return { lowStock, outOfStock, stockValue };
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesFilter =
        stockFilter === 'all' ||
        (stockFilter === 'low' && Number(product.quantity) <= Number(product.reorder_level));

      const q = searchQuery.trim().toLowerCase();
      if (!q) return matchesFilter;

      const haystack = `${product.name} ${product.category} ${product.sku || ''}`.toLowerCase();
      return matchesFilter && haystack.includes(q);
    });
  }, [products, searchQuery, stockFilter]);

  const openAddModal = () => {
    setEditingProduct(null);
    setFormState(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setFormState({
      name: product.name,
      category: product.category || 'General',
      sku: product.sku || '',
      quantity: String(product.quantity),
      costPrice: String(product.cost_price),
      sellingPrice: String(product.selling_price),
      reorderLevel: String(product.reorder_level),
      unit: product.unit || 'piece',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');
    setSaving(true);

    const payload = {
      name: formState.name.trim(),
      category: formState.category.trim() || 'General',
      sku: formState.sku.trim() || null,
      quantity: Number(formState.quantity),
      costPrice: Number(formState.costPrice),
      sellingPrice: Number(formState.sellingPrice),
      reorderLevel: Number(formState.reorderLevel),
      unit: formState.unit.trim() || 'piece',
    };

    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
        setSuccessMsg(t('प्रोडक्ट अपडेट किया गया।', 'Product updated successfully.'));
      } else {
        await createProduct(payload);
        setSuccessMsg(t('नया प्रोडक्ट जोड़ा गया।', 'Product added to inventory.'));
      }
      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      setFormError(err?.message || t('प्रोडक्ट सेव नहीं हो सका।', 'Failed to save product.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (product) => {
    setErrorMsg('');
    setSuccessMsg('');
    setDeletingId(product.id);
    try {
      await deleteProduct(product.id);
      setSuccessMsg(t(`"${product.name}" हटाया गया।`, `"${product.name}" deleted.`));
      await loadProducts();
      await refreshShop();
    } catch (err) {
      setErrorMsg(err?.message || t('प्रोडक्ट हटाया नहीं जा सका।', 'Could not delete product.'));
    } finally {
      setDeletingId('');
    }
  };

  const getStockStatus = (product) => {
    if (Number(product.quantity) === 0) {
      return { label: t('स्टॉक समाप्त', 'Out of Stock'), variant: 'danger' };
    }
    if (Number(product.quantity) <= Number(product.reorder_level)) {
      return { label: t('कम स्टॉक', 'Low Stock'), variant: 'warning' };
    }
    return { label: t('पर्याप्त', 'In Stock'), variant: 'success' };
  };

  return (
    <div>
      <PageHeader
        title={t('स्टॉक और इन्वेंटरी', 'Inventory Management')}
        subtitle={t(
          'दुकान के सभी सामान, खरीद मूल्य, बिक्री मूल्य और कम स्टॉक की स्थिति',
          'Manage shop products, stock quantities, cost price, selling price, and low-stock indicators'
        )}
        rightSlot={
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t('नया प्रोडक्ट जोड़ें', 'Add Product')}</span>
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
          <button type="button" onClick={loadProducts} className="font-semibold underline">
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

      {/* Inventory Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title={t('कुल आइटम (SKUs)', 'Total Products')}
          value={formatNumber(products.length)}
          helper={t('सभी श्रेणियाँ शामिल', 'Across all store categories')}
          icon={Package}
          tone="teal"
        />
        <StatCard
          title={t('कम / समाप्त स्टॉक', 'Low or Out of Stock')}
          value={formatNumber(summary.lowStock + summary.outOfStock)}
          helper={`${summary.outOfStock} ${t('पूरी तरह समाप्त', 'completely out of stock')}`}
          icon={AlertTriangle}
          tone="amber"
        />
        <StatCard
          title={t('कुल स्टॉक मूल्य (लागत)', 'Stock Value (Cost)')}
          value={formatCurrency(summary.stockValue)}
          helper={t('मौजूदा इन्वेंटरी का लागत मूल्य', 'Current on-hand cost valuation')}
          icon={CheckCircle2}
          tone="green"
        />
      </section>

      {/* Filters & Table */}
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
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
              placeholder={t('प्रोडक्ट खोजें...', 'Search product name or SKU...')}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStockFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                stockFilter === 'all'
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {t('सभी प्रोडक्ट्स', 'All Products')} ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setStockFilter('low')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                stockFilter === 'low'
                  ? 'bg-amber-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {t('कम स्टॉक अलर्ट', 'Low Stock Only')} ({summary.lowStock + summary.outOfStock})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-slate-600">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
            <span>{t('स्टॉक लोड हो रहा है...', 'Loading products...')}</span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-slate-500">
              {products.length === 0
                ? t('आपकी इन्वेंटरी खाली है। ऊपर "नया प्रोडक्ट जोड़ें" बटन दबाएँ।', 'Your inventory is empty. Click "Add Product" above to get started.')
                : t('कोई प्रोडक्ट नहीं मिला।', 'No matching products found.')}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="pb-3 pr-4">{t('प्रोडक्ट का नाम', 'Product Name')}</th>
                    <th className="pb-3 pr-4">{t('श्रेणी', 'Category')}</th>
                    <th className="pb-3 pr-4 text-right">{t('स्टॉक मात्रा', 'Stock Qty')}</th>
                    <th className="pb-3 pr-4 text-right">{t('खरीद मूल्य', 'Cost Price')}</th>
                    <th className="pb-3 pr-4 text-right">{t('बिक्री मूल्य', 'Selling Price')}</th>
                    <th className="pb-3 pr-4 text-right">{t('स्थिति', 'Status')}</th>
                    <th className="pb-3 text-right">{t('कार्रवाई', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.map((product) => {
                    const status = getStockStatus(product);
                    return (
                      <tr key={product.id} className="hover:bg-slate-50">
                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-slate-900">{product.name}</p>
                            {product.is_demo && <StatusBadge variant="info">DEMO</StatusBadge>}
                          </div>
                          {product.sku && <p className="text-xs text-slate-500">{product.sku}</p>}
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-slate-600">{product.category}</td>
                        <td className="py-3.5 pr-4 text-right font-semibold text-slate-900 tabular-nums">
                          {product.quantity} {product.unit}
                        </td>
                        <td className="py-3.5 pr-4 text-right text-slate-600 tabular-nums">
                          {formatCurrency(product.cost_price)}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(product.selling_price)}
                        </td>
                        <td className="py-3.5 pr-4 text-right">
                          <StatusBadge variant={status.variant}>{status.label}</StatusBadge>
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(product)}
                              title={t('संपादित करें', 'Edit product')}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700"
                            >
                              <Edit3 className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === product.id}
                              onClick={() => handleDeleteProduct(product)}
                              title={t('हटाएँ', 'Delete product')}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {filteredProducts.map((product) => {
                const status = getStockStatus(product);
                return (
                  <div
                    key={product.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-semibold text-slate-900">{product.name}</p>
                          {product.is_demo && <StatusBadge variant="info">DEMO</StatusBadge>}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {product.category} {product.sku ? `• ${product.sku}` : ''}
                        </p>
                      </div>
                      <StatusBadge variant={status.variant}>{status.label}</StatusBadge>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200/80 pt-2.5 text-xs">
                      <div>
                        <p className="text-slate-500">{t('स्टॉक', 'Stock')}</p>
                        <p className="font-semibold text-slate-900 tabular-nums">
                          {product.quantity} {product.unit}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">{t('खरीद', 'Cost')}</p>
                        <p className="font-medium text-slate-700 tabular-nums">
                          {formatCurrency(product.cost_price)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">{t('बिक्री', 'Selling')}</p>
                        <p className="font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(product.selling_price)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex justify-end gap-2 border-t border-slate-200/80 pt-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(product)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('संपादित', 'Edit')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === product.id}
                        onClick={() => handleDeleteProduct(product)}
                        className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('हटाएँ', 'Delete')}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-semibold text-slate-900">
                {editingProduct
                  ? t('प्रोडक्ट अपडेट करें', 'Edit Product')
                  : t('नया प्रोडक्ट जोड़ें', 'Add New Product')}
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

            <form onSubmit={handleSaveProduct} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">
                    {t('प्रोडक्ट का नाम *', 'Product Name *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                    placeholder="e.g. Aashirvaad Atta 10kg"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('श्रेणी', 'Category')}
                  </label>
                  <input
                    type="text"
                    value={formState.category}
                    onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('SKU (वैकल्पिक)', 'SKU (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={formState.sku}
                    onChange={(e) => setFormState((s) => ({ ...s, sku: e.target.value }))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('स्टॉक मात्रा *', 'Stock Quantity *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={formState.quantity}
                    onChange={(e) => setFormState((s) => ({ ...s, quantity: e.target.value }))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('इकाई (Unit)', 'Unit')}
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.unit}
                    onChange={(e) => setFormState((s) => ({ ...s, unit: e.target.value }))}
                    placeholder="packet / piece / kg"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('खरीद मूल्य (₹) *', 'Cost Price (₹) *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={formState.costPrice}
                    onChange={(e) => setFormState((s) => ({ ...s, costPrice: e.target.value }))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('बिक्री मूल्य (₹) *', 'Selling Price (₹) *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={formState.sellingPrice}
                    onChange={(e) => setFormState((s) => ({ ...s, sellingPrice: e.target.value }))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">
                    {t('कम स्टॉक सीमा (Reorder Level)', 'Reorder Level')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={formState.reorderLevel}
                    onChange={(e) => setFormState((s) => ({ ...s, reorderLevel: e.target.value }))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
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
                  <span>{editingProduct ? t('अपडेट करें', 'Save Changes') : t('सेव करें', 'Add Product')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
