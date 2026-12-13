import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import AuthShell from '../../components/AuthShell';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export default function ResetPasswordPage() {
  const { t } = useLanguage();
  const { updatePassword, session, isSupabaseConfigured } = useAuth();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (password.length < 6) {
      setErrorMsg(t('पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।', 'Password must be at least 6 characters.'));
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(t('दोनों पासवर्ड मेल नहीं खाते।', 'Passwords do not match.'));
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(password);
      setDone(true);
      setTimeout(() => navigate('/', { replace: true }), 1500);
    } catch (err) {
      setErrorMsg(err?.message || t('पासवर्ड अपडेट नहीं हो सका।', 'Could not update password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title={t('नया पासवर्ड सेट करें', 'Set New Password')}
      subtitle={t(
        'अपने खाते के लिए एक नया सुरक्षित पासवर्ड चुनें',
        'Choose a new password for your DukaanDost AI account'
      )}
    >
      {done ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t('पासवर्ड बदल गया!', 'Password updated!')}</p>
            <p className="mt-1 text-emerald-800">
              {t('आपको डैशबोर्ड पर भेजा जा रहा है...', 'Redirecting you to your dashboard...')}
            </p>
          </div>
        </div>
      ) : !session ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            {t(
              'पासवर्ड बदलने के लिए कृपया अपने ईमेल में आए रीसेट लिंक से इस पेज को खोलें।',
              'Open this page using the password reset link sent to your email.'
            )}
          </div>
          <Link
            to="/forgot-password"
            className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
          >
            {t('नया रीसेट लिंक मँगवाएँ', 'Request Reset Link')}
          </Link>
        </div>
      ) : (
        <>
          {errorMsg && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reset-pass" className="block text-xs font-medium text-slate-700">
                {t('नया पासवर्ड', 'New Password')}
              </label>
              <input
                id="reset-pass"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reset-confirm" className="block text-xs font-medium text-slate-700">
                {t('नया पासवर्ड कन्फर्म करें', 'Confirm New Password')}
              </label>
              <input
                id="reset-confirm"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isSupabaseConfigured}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{t('पासवर्ड अपडेट करें', 'Update Password')}</span>
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
