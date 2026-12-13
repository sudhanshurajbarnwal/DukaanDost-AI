import { AlertTriangle, Languages, Store } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function AuthShell({ title, subtitle, children }) {
  const { language, toggleLanguage, t } = useLanguage();
  const { isSupabaseConfigured } = useAuth();

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Store className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-base font-bold leading-tight text-slate-900">DukaanDost AI</p>
              <p className="text-xs text-slate-500">दुकानदोस्त AI</p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Languages className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>{language === 'hi' ? 'EN' : 'हिंदी'}</span>
          </button>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {t('Supabase कॉन्फ़िग नहीं किया गया है', 'Supabase credentials are not configured')}
              </p>
              <p className="mt-1 text-amber-800">
                {t(
                  'लॉगिन और डेटा सेव करने के लिए client/.env में VITE_SUPABASE_URL और VITE_SUPABASE_ANON_KEY जोड़ें।',
                  'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to client/.env (and SUPABASE_URL, SUPABASE_ANON_KEY to server/.env).'
                )}
              </p>
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7">
          <div className="mb-5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
