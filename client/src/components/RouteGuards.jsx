import { Loader2 } from 'lucide-react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

function FullScreenSpinner({ label }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-medium text-slate-700 shadow-xs">
        <Loader2 className="h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { t } = useLanguage();
  const { user, shop, authLoading, shopLoading, shopError, refreshShop } = useAuth();
  const location = useLocation();

  if (authLoading || (user && shopLoading && !shop)) {
    return <FullScreenSpinner label={t('खाता लोड हो रहा है...', 'Loading your shop account...')} />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (shopError && !shop) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-xl border border-red-200 bg-white p-6 text-center shadow-xs">
          <p className="text-sm font-semibold text-red-800">{shopError}</p>
          <button
            type="button"
            onClick={refreshShop}
            className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            {t('पुनः प्रयास करें', 'Retry')}
          </button>
        </div>
      </div>
    );
  }

  if (!shop) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}

export function AuthOnlyRoute() {
  const { t } = useLanguage();
  const { user, shop, authLoading, shopLoading } = useAuth();

  if (authLoading || (user && shopLoading)) {
    return <FullScreenSpinner label={t('जाँच हो रही है...', 'Checking session...')} />;
  }

  if (user) {
    return <Navigate to={shop ? '/' : '/onboarding'} replace />;
  }

  return <Outlet />;
}

export function OnboardingRoute() {
  const { t } = useLanguage();
  const { user, shop, authLoading, shopLoading } = useAuth();

  if (authLoading || (user && shopLoading)) {
    return <FullScreenSpinner label={t('लोड हो रहा है...', 'Loading...')} />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (shop) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
