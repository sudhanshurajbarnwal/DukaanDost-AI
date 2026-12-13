import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  Bot,
  Database,
  IndianRupee,
  Languages,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Package,
  Receipt,
  RefreshCw,
  RotateCcw,
  Store,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { clearShopDemoData, fetchBackendHealth, resetShopDemoData } from '../lib/api';

const NAV_ITEMS = [
  { to: '/', labelHi: 'डैशबोर्ड', labelEn: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/assistant', labelHi: 'AI सहायक', labelEn: 'AI Assistant', icon: Bot },
  { to: '/inventory', labelHi: 'स्टॉक / इन्वेंटरी', labelEn: 'Inventory', icon: Package },
  { to: '/sales', labelHi: 'बिक्री खाता', labelEn: 'Sales', icon: IndianRupee },
  { to: '/expenses', labelHi: 'खर्च', labelEn: 'Expenses', icon: Wallet },
  { to: '/reports', labelHi: 'रिपोर्ट्स', labelEn: 'Reports', icon: BarChart3 },
];

const MOBILE_BAR_ITEMS = [
  { to: '/', labelHi: 'डैशबोर्ड', labelEn: 'Home', icon: LayoutDashboard, end: true },
  { to: '/assistant', labelHi: 'AI', labelEn: 'AI', icon: Bot },
  { to: '/inventory', labelHi: 'स्टॉक', labelEn: 'Stock', icon: Package },
  { to: '/sales', labelHi: 'बिक्री', labelEn: 'Sales', icon: Receipt },
];

export default function AppLayout() {
  const { language, toggleLanguage, t } = useLanguage();
  const { user, profile, shop, demoStatus, refreshShop, signOut } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [health, setHealth] = useState({ status: 'checking', app: '' });
  const [demoActionLoading, setDemoActionLoading] = useState('');
  const [demoBannerMsg, setDemoBannerMsg] = useState('');
  const [dataVersion, setDataVersion] = useState(0);

  const checkHealth = useCallback(async () => {
    setHealth((prev) => ({ ...prev, status: 'checking' }));
    try {
      const data = await fetchBackendHealth();
      if (data?.status === 'ok') {
        setHealth({ status: 'online', app: data.app || 'DukaanDost AI' });
      } else {
        setHealth({ status: 'offline', app: '' });
      }
    } catch {
      setHealth({ status: 'offline', app: '' });
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const handleClearDemo = async () => {
    setDemoActionLoading('clear');
    setDemoBannerMsg('');
    try {
      await clearShopDemoData();
      await refreshShop();
      setDataVersion((v) => v + 1);
      setDemoBannerMsg(
        t(
          'सभी डेमो रिकॉर्ड हटा दिए गए हैं। अब आप अपनी वास्तविक दुकान का डेटा जोड़ सकते हैं।',
          'All DEMO records cleared. Your shop is ready for real transactions.'
        )
      );
    } catch (err) {
      setDemoBannerMsg(err?.message || t('डेमो डेटा साफ़ नहीं हो सका।', 'Failed to clear demo data.'));
    } finally {
      setDemoActionLoading('');
    }
  };

  const handleResetDemo = async () => {
    setDemoActionLoading('reset');
    setDemoBannerMsg('');
    try {
      await resetShopDemoData();
      await refreshShop();
      setDataVersion((v) => v + 1);
      setDemoBannerMsg(
        t('डेमो डेटा फिर से रीसेट हो गया है।', 'Sample DEMO data has been reset.')
      );
    } catch (err) {
      setDemoBannerMsg(err?.message || t('डेमो डेटा रीसेट नहीं हो सका।', 'Failed to reset demo data.'));
    } finally {
      setDemoActionLoading('');
    }
  };

  const shopTitle = shop?.shop_name || 'DukaanDost AI';
  const ownerTitle = profile?.full_name || user?.email || '';

  const renderNavLinks = (onNavigate) => (
    <nav className="space-y-1" aria-label="Primary Navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-200'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t(item.labelHi, item.labelEn)}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  const renderSidebarFooter = () => (
    <div className="space-y-2.5 border-t border-slate-200 p-4">
      <button
        type="button"
        onClick={toggleLanguage}
        className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
      >
        <span className="flex items-center gap-2">
          <Languages className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <span>{t('भाषा: हिंदी', 'Language: English')}</span>
        </span>
        <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-teal-700 ring-1 ring-slate-200">
          {language === 'hi' ? 'EN' : 'हिं'}
        </span>
      </button>

      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              health.status === 'online'
                ? 'bg-emerald-500'
                : health.status === 'checking'
                  ? 'bg-amber-400'
                  : 'bg-red-500'
            }`}
          />
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-800">
              {health.status === 'online'
                ? t('सर्वर जुड़ा है', 'Backend Connected')
                : health.status === 'checking'
                  ? t('जाँच हो रही है...', 'Checking API...')
                  : t('सर्वर ऑफ़लाइन', 'Backend Offline')}
            </p>
            <p className="truncate text-[11px] text-slate-500">/api/health</p>
          </div>
        </div>
        <button
          type="button"
          onClick={checkHealth}
          title={t('कनेक्शन फिर जाँचें', 'Re-check API connection')}
          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={signOut}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t('लॉगआउट करें', 'Log Out')}</span>
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white">
            <Store className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight text-slate-900">DukaanDost AI</p>
            <p className="text-xs text-slate-500">दुकानदोस्त AI</p>
          </div>
        </div>

        <div className="border-b border-slate-100 px-4 py-3">
          <div className="rounded-lg bg-slate-50 px-3 py-2.5 ring-1 ring-slate-200/80">
            <p className="truncate text-xs font-semibold text-slate-800">{shopTitle}</p>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              {ownerTitle} {shop?.business_type ? `• ${shop.business_type}` : ''}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">{renderNavLinks()}</div>

        {renderSidebarFooter()}
      </aside>

      {/* Mobile & Tablet Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={t('मेनू खोलें', 'Open navigation menu')}
            className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-teal-700 text-white">
              <Store className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="truncate text-sm font-bold text-slate-900">{shopTitle}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span
            title={health.status === 'online' ? 'Backend Online' : 'Backend Offline'}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
              health.status === 'online'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                health.status === 'online' ? 'bg-emerald-500' : 'bg-red-500'
              }`}
            />
            API
          </span>

          <button
            type="button"
            onClick={toggleLanguage}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-slate-100"
          >
            {language === 'hi' ? 'EN' : 'हिंदी'}
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setDrawerOpen(false)} />
          <div className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
                  <Store className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">DukaanDost AI</p>
                  <p className="text-[11px] text-slate-500">दुकानदोस्त AI</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label={t('मेनू बंद करें', 'Close navigation menu')}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="border-b border-slate-100 px-4 py-3">
              <p className="truncate text-xs font-semibold text-slate-800">{shopTitle}</p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                {ownerTitle} {shop?.business_type ? `• ${shop.business_type}` : ''}
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-4">
              {renderNavLinks(() => setDrawerOpen(false))}
            </div>

            {renderSidebarFooter()}
          </div>
        </div>
      )}

      {/* Main Page Content */}
      <div className="lg:pl-64">
        <main className="mx-auto max-w-7xl px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-7">
          {demoStatus?.hasDemoData && (
            <div className="mb-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    {t(
                      'सैंपल DEMO डेटा सक्रिय है (आपके दुकान खाते में अलग से सुरक्षित)',
                      'Sample DEMO data is active (isolated to your shop)'
                    )}
                  </p>
                  <p className="mt-0.5 text-amber-800">
                    {demoStatus.counts.products} {t('प्रोडक्ट्स', 'products')} •{' '}
                    {demoStatus.counts.sales} {t('बिक्री', 'sales')} •{' '}
                    {demoStatus.counts.expenses} {t('खर्च', 'expenses')} —{' '}
                    {t(
                      'असली काम शुरू करने पर आप इन्हें एक क्लिक में हटा सकते हैं।',
                      'Clear demo records anytime when ready for real shop data.'
                    )}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={Boolean(demoActionLoading)}
                  onClick={handleResetDemo}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                >
                  {demoActionLoading === 'reset' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{t('डेमो रीसेट', 'Reset Demo')}</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(demoActionLoading)}
                  onClick={handleClearDemo}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  {demoActionLoading === 'clear' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{t('डेमो डेटा हटाएँ', 'Clear Demo Data')}</span>
                </button>
              </div>
            </div>
          )}

          {demoBannerMsg && (
            <div
              role="status"
              className="mb-5 flex items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900"
            >
              <span>{demoBannerMsg}</span>
              <button
                type="button"
                onClick={() => setDemoBannerMsg('')}
                className="rounded p-1 text-teal-700 hover:bg-teal-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <Outlet context={{ dataVersion, bumpDataVersion: () => setDataVersion((v) => v + 1) }} />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white lg:hidden"
      >
        {MOBILE_BAR_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium ${
                  isActive ? 'text-teal-700' : 'text-slate-500 hover:text-slate-800'
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="truncate">{t(item.labelHi, item.labelEn)}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium text-slate-500 hover:text-slate-800"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
          <span>{t('और', 'More')}</span>
        </button>
      </nav>
    </div>
  );
}
