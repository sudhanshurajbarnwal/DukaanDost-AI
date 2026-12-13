import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, UserPlus } from 'lucide-react';
import AuthShell from '../../components/AuthShell';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export default function SignupPage() {
  const { t } = useLanguage();
  const { signUp, isSupabaseConfigured } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    if (!fullName.trim()) {
      setErrorMsg(t('कृपया अपना पूरा नाम लिखें।', 'Please enter your full name.'));
      return;
    }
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
      const data = await signUp({
        email: email.trim(),
        password,
        fullName: fullName.trim(),
      });

      if (data?.session) {
        navigate('/onboarding', { replace: true });
      } else {
        setVerificationSent(true);
      }
    } catch (err) {
      const msg = err?.message || '';
      const lower = msg.toLowerCase();
      if (lower.includes('rate limit') || err?.status === 429) {
        setErrorMsg(
          t(
            'Supabase ईमेल सीमा (rate limit) पूरी हो गई है (फ्री प्लान में ~2 ईमेल/घंटा)। थोड़ी देर बाद प्रयास करें, या Supabase Dashboard → Authentication → Providers → Email में "Confirm email" बंद करें / Custom SMTP जोड़ें।',
            'Supabase email rate limit exceeded (default built-in mailer allows ~2 emails/hour). Wait before retrying, or in Supabase Dashboard → Authentication → Providers → Email, disable "Confirm email" for testing or configure Custom SMTP.'
          )
        );
      } else {
        setErrorMsg(msg || t('खाता बनाने में समस्या आई।', 'Could not create account.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title={t('नया दुकान खाता बनाएँ', 'Create Shopkeeper Account')}
      subtitle={t(
        'अपनी दुकान का डिजिटल बहीखाता शुरू करने के लिए साइन अप करें',
        'Sign up to set up your shop and start tracking inventory & sales'
      )}
    >
      {verificationSent ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {t('सत्यापन ईमेल भेजा गया!', 'Verification email sent!')}
              </p>
              <p className="mt-1 text-emerald-800">
                {t(
                  `हमने ${email} पर एक सत्यापन लिंक भेजा है। ईमेल कन्फर्म करने के बाद लॉगिन करें।`,
                  `We sent a confirmation link to ${email}. Confirm your email, then log in to complete shop onboarding.`
                )}
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
          >
            {t('लॉगिन पेज पर जाएँ', 'Go to Login')}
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

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="signup-name" className="block text-xs font-medium text-slate-700">
                {t('दुकान मालिक का नाम', 'Full Name')}
              </label>
              <input
                id="signup-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('जैसे: राजेश शर्मा', 'e.g. Rajesh Sharma')}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="signup-email" className="block text-xs font-medium text-slate-700">
                {t('ईमेल पता', 'Email address')}
              </label>
              <input
                id="signup-email"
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
              <label htmlFor="signup-password" className="block text-xs font-medium text-slate-700">
                {t('पासवर्ड (न्यूनतम 6 अक्षर)', 'Password (min 6 characters)')}
              </label>
              <input
                id="signup-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="signup-confirm" className="block text-xs font-medium text-slate-700">
                {t('पासवर्ड की पुष्टि करें', 'Confirm Password')}
              </label>
              <input
                id="signup-confirm"
                type="password"
                autoComplete="new-password"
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
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{t('खाता बनाएँ', 'Create Account')}</span>
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            {t('पहले से खाता है?', 'Already have an account?')}{' '}
            <Link to="/login" className="font-semibold text-teal-700 hover:text-teal-800">
              {t('लॉगिन करें', 'Log in')}
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
