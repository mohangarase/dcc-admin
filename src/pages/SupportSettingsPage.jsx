import { useEffect, useState } from 'react';
import { Phone, MessageCircle, Save, CheckCircle2, AlertCircle, MapPin, Clock } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { GradientLoader } from '../components/GradientLoader';

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-500/20';

export function SupportSettingsPage() {
  const [form, setForm] = useState({
    centerName: 'Dhakshita Computer Center',
    address: 'Main Education Campus, Computer Training Wing',
    timings: 'Monday – Saturday: 8:00 AM – 7:00 PM',
    callNumber: '+919999999999',
    whatsappNumber: '919999999999',
    supportEmail: '',
    aboutText:
      'Dhakshita Computer Center (DCC) is dedicated to empowering students with practical computer education, MS Office mastery, programming fundamentals, English & Hindi typing skills, live classes, and interactive online mock tests.',
    directorName: 'DCC Faculty & Administration',
    establishedYear: '2020',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .getSettings()
      .then((data) => {
        if (data) setForm((prev) => ({ ...prev, ...data }));
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load settings'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    setSaving(true);
    try {
      const res = await adminApi.updateSettings(form);
      if (res?.data) setForm((prev) => ({ ...prev, ...res.data }));
      setSavedMsg(res?.message || 'Call & WhatsApp numbers updated!');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save contact settings');
    } finally {
      setSaving(false);
    }
  }

  const waDigits = String(form.whatsappNumber || '').replace(/\D/g, '');
  const normalizedWa = waDigits.length === 10 ? `91${waDigits}` : waDigits;

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
          <Phone className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Call &amp; WhatsApp Support Settings</h2>
          <p className="text-sm text-slate-500">
            Update the Call &amp; WhatsApp numbers shown to students on the Web Portal &amp; Mobile App.
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {loading ? (
        <GradientLoader message="Loading settings..." />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSave}
            className="lg:col-span-7 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Call Phone Number *
                </label>
                <input
                  required
                  value={form.callNumber}
                  onChange={(e) => setForm({ ...form, callNumber: e.target.value })}
                  placeholder="+919876543210"
                  className={inputClass}
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Shown on Call buttons (e.g. +919876543210)
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  WhatsApp Number *
                </label>
                <input
                  required
                  value={form.whatsappNumber}
                  onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                  placeholder="919876543210 or 9876543210"
                  className={inputClass}
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  10-digit numbers automatically use +91 prefix for WhatsApp
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Center Name</label>
              <input
                value={form.centerName}
                onChange={(e) => setForm({ ...form, centerName: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Address</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Center Timings
                </label>
                <input
                  value={form.timings}
                  onChange={(e) => setForm({ ...form, timings: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Support Email (Optional)
                </label>
                <input
                  type="email"
                  value={form.supportEmail}
                  onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                  placeholder="info@dakshita.com"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Director / Head Instructor
                </label>
                <input
                  value={form.directorName || ''}
                  onChange={(e) => setForm({ ...form, directorName: e.target.value })}
                  placeholder="DCC Faculty & Administration"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Established Year
                </label>
                <input
                  value={form.establishedYear || ''}
                  onChange={(e) => setForm({ ...form, establishedYear: e.target.value })}
                  placeholder="2020"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                About Center (Shown on About Us Page in Web &amp; App)
              </label>
              <textarea
                rows={3}
                value={form.aboutText || ''}
                onChange={(e) => setForm({ ...form, aboutText: e.target.value })}
                placeholder="Describe Dhakshita Computer Center..."
                className={inputClass}
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Contact Settings'}
              </button>
            </div>
          </form>

          {/* Live Student Preview Card */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Live Preview (Student View)</h3>
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5 space-y-4">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 text-brand-600 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-slate-900">{form.centerName}</p>
                  <p className="text-xs text-slate-600">{form.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 text-brand-600 shrink-0" />
                <p className="text-xs text-slate-600">{form.timings}</p>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <a
                  href={`tel:${form.callNumber}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  <Phone className="h-3.5 w-3.5" /> Call ({form.callNumber})
                </a>
                <a
                  href={`https://wa.me/${normalizedWa}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp (+{normalizedWa})
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
