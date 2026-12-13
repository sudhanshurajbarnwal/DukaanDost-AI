import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, Mail } from 'lucide-react';
import AuthShell from '../../components/AuthShell';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export default function ForgotPasswordPage() {
  const { t } = useLanguage();
  const { resetPasswordForEmail, isSupabaseConfigured } = useAuth();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    if (!email.trim()) {
      setErrorMsg(t('कृपया अपना ईमेल पता दर्ज करें।', 'Please enter your email address.'));
      return;
    }

    setSubmitting(true);
    try {
      await resetPasswordForEmail(email.trim());
      setSent(true);
    } catch (err) {
      const msg = err?.message || '';
      const lower = msg.toLowerCase();
      if (lower.includes('rate limit') || err?.status === 429) {
        setErrorMsg(
          t(
            'Supabase ईमेल सीमा (rate limit) पूरी हो गई है। कृपया थोड़ी देर बाद प्रयास करें या Custom SMTP सेट करें।',
            'Supabase email rate limit exceeded (~2 emails/hour on default mailer). Please wait before retrying or configure Custom SMTP.'
          )
        );
      } else {
        setErrorMsg(msg || t('रीसेट लिंक भेजने में त्रुटि हुई।', 'Failed to send reset link.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title={t('पासवर्ड रीसेट करें', 'Forgot Password')}
      subtitle={t(
        'अपना ईमेल दर्ज करें — हम आपको पासवर्ड बदलने का लिंक भेजेंगे',
        'Enter your email and we will send you a password reset link'
      )}
    >
      {sent ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">{t('रीसेट ईमेल भेजा गया', 'Reset email sent')}</p>
              <p className="mt-1 text-emerald-800">
                {t(
                  `यदि ${email} पंजीकृत है, तो आपको पासवर्ड रीसेट लिंक प्राप्त होगा।`,
                  `If ${email} is registered, you will receive a password reset link shortly.`
                )}
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t('लॉगिन पर वापस जाएँ', 'Back to Login')}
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
              <label htmlFor="forgot-email" className="block text-xs font-medium text-slate-700">
                {t('ईमेल पता', 'Email address')}
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="shopkeeper@example.com"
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
                <Mail className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{t('रीसेट लिंक भेजें', 'Send Reset Link')}</span>
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            <Link to="/login" className="font-semibold text-teal-700 hover:text-teal-800">
              {t('लॉगिन पर वापस जाएँ', 'Back to Login')}
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
