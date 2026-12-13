import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, LogOut, Store } from 'lucide-react';
import AuthShell from '../../components/AuthShell';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { submitShopOnboarding } from '../../lib/api';

const BUSINESS_CATEGORIES = [
  'Kirana / Grocery Store',
  'General Store',
  'Medical / Pharmacy',
  'Dairy & Bakery',
  'Stationery & Books',
  'Hardware & Electrical',
  'Clothing & Apparel',
  'Other Retail',
];

export default function OnboardingPage() {
  const { t } = useLanguage();
  const { user, profile, refreshShop, signOut } = useAuth();
  const navigate = useNavigate();

  const [ownerName, setOwnerName] = useState(
    profile?.full_name || user?.user_metadata?.full_name || ''
  );
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [businessType, setBusinessType] = useState(BUSINESS_CATEGORIES[0]);
  const [address, setAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [seedDemo, setSeedDemo] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    setSubmitting(true);
    try {
      await submitShopOnboarding({
        ownerName: ownerName.trim(),
        shopName: shopName.trim(),
        phone: phone.trim(),
        businessType,
        address: address.trim(),
        gstNumber: gstNumber.trim() || null,
        seedDemo,
      });

      await refreshShop();
      navigate('/', { replace: true });
    } catch (err) {
      setErrorMsg(
        err?.message || t('दुकान सेटअप सेव नहीं हो सका।', 'Could not complete shop onboarding.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title={t('अपनी दुकान का विवरण भरें', 'Set up your Shop')}
      subtitle={t(
        'केवल एक बार का सेटअप — आपका सारा डेटा आपके खाते तक सुरक्षित रहेगा',
        'One-time shop setup — all inventory, sales, and expenses stay private to your account'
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

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label htmlFor="ob-owner" className="block text-xs font-medium text-slate-700">
            {t('मालिक का नाम *', 'Owner Name *')}
          </label>
          <input
            id="ob-owner"
            type="text"
            required
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            placeholder={t('जैसे: राजेश शर्मा', 'e.g. Rajesh Sharma')}
            className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="ob-shop" className="block text-xs font-medium text-slate-700">
            {t('दुकान का नाम *', 'Shop Name *')}
          </label>
          <input
            id="ob-shop"
            type="text"
            required
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder={t('जैसे: शर्मा किराना स्टोर', 'e.g. Sharma Kirana Store')}
            className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ob-phone" className="block text-xs font-medium text-slate-700">
              {t('फ़ोन नंबर *', 'Phone Number *')}
            </label>
            <input
              id="ob-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ob-category" className="block text-xs font-medium text-slate-700">
              {t('व्यापार श्रेणी *', 'Business Category *')}
            </label>
            <select
              id="ob-category"
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              {BUSINESS_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="ob-address" className="block text-xs font-medium text-slate-700">
            {t('दुकान का पता *', 'Shop Address *')}
          </label>
          <input
            id="ob-address"
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={t('जैसे: 42 राजवाड़ा मार्केट, इंदौर', 'e.g. 42 Rajwada Market, Indore')}
            className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="ob-gst" className="block text-xs font-medium text-slate-700">
            {t('GST नंबर (वैकल्पिक)', 'GST Number (Optional)')}
          </label>
          <input
            id="ob-gst"
            type="text"
            value={gstNumber}
            onChange={(e) => setGstNumber(e.target.value)}
            placeholder="23ABCDE1234F1Z5"
            className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/60 p-3 text-xs text-teal-900">
          <input
            type="checkbox"
            checked={seedDemo}
            onChange={(e) => setSeedDemo(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-teal-400 text-teal-700 focus:ring-teal-600"
          />
          <div>
            <p className="font-semibold">
              {t(
                'शुरुआत के लिए डेमो प्रोडक्ट्स और नमूना लेनदेन जोड़ें',
                'Start with isolated sample demo products & transactions'
              )}
            </p>
            <p className="mt-0.5 text-teal-800">
              {t(
                'Surf, Soap, Notebook, Maggi, Shampoo और सैंपल बिक्री/खर्च (DEMO लेबल के साथ) जुड़ेंगे — आप कभी भी एक क्लिक में हटा सकते हैं।',
                'Adds 5 sample items (Surf, Soap, Notebook, Maggi, Shampoo) + clearly labelled DEMO records that you can clear anytime.'
              )}
            </p>
          </div>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{t('दुकान शुरू करें', 'Complete Shop Setup')}</span>
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className="flex items-center gap-1.5 truncate">
          <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{user?.email}</span>
        </span>
        <button
          type="button"
          onClick={signOut}
          className="inline-flex shrink-0 items-center gap-1 font-medium text-slate-600 hover:text-red-700"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('लॉगआउट', 'Log out')}</span>
        </button>
      </div>
    </AuthShell>
  );
}
