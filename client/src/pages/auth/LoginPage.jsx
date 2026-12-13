import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, LogIn } from 'lucide-react';
import AuthShell from '../../components/AuthShell';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export default function LoginPage() {
  const { t } = useLanguage();
  const { signIn, isSupabaseConfigured } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg(t('कृपया ईमेल और पासवर्ड दोनों भरें।', 'Please enter both email and password.'));
      return;
    }

    setSubmitting(true);
    try {
      await signIn({ email: trimmedEmail, password });
      navigate('/', { replace: true });
    } catch (err) {
      const msg = err?.message || t('लॉगिन विफल रहा।', 'Login failed.');
      if (msg.toLowerCase().includes('email not confirmed')) {
        setErrorMsg(
          t(
            'आपका ईमेल अभी सत्यापित नहीं हुआ है। कृपया अपने इनबॉक्स में भेजे गए लिंक पर क्लिक करें।',
            'Your email is not verified yet. Please check your inbox and click the verification link.'
          )
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title={t('दुकान में लॉगिन करें', 'Log in to your Shop')}
      subtitle={t(
        'अपने दुकानदोस्त AI खाते और बहीखाते तक पहुँचें',
        'Access your DukaanDost AI shop dashboard and ledger'
      )}
    >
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
          <label htmlFor="login-email" className="block text-xs font-medium text-slate-700">
            {t('ईमेल पता', 'Email address')}
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="shopkeeper@example.com"
            className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
              {t('पासवर्ड', 'Password')}
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              {t('पासवर्ड भूल गए?', 'Forgot password?')}
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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
            <LogIn className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{t('लॉगिन करें', 'Log In')}</span>
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-slate-600">
        {t('नया खाता बनाना है?', "Don't have an account?")}{' '}
        <Link to="/signup" className="font-semibold text-teal-700 hover:text-teal-800">
          {t('साइन अप करें', 'Create account')}
        </Link>
      </p>
    </AuthShell>
  );
}
