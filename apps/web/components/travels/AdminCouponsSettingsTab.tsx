'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Coupon = {
  id: string;
  code: string;
  discount_type: 'flat' | 'percent';
  discount_value: number;
  min_amount: number;
  is_active: boolean;
};

export default function AdminCouponsSettingsTab({
  businessId,
  businessName,
}: {
  businessId: string;
  businessName: string;
}) {
  // UPI Settings
  const [upiId, setUpiId] = useState('');
  const [upiName, setUpiName] = useState(businessName);
  const [supportPhone, setSupportPhone] = useState('');
  const [invoiceTerms, setInvoiceTerms] = useState(
    'Toll, parking, aur state tax actual basis par extra honge.'
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Coupons
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState('500');
  const [minAmount, setMinAmount] = useState('0');
  const [error, setError] = useState('');

  async function loadAll() {
    const [setRes, coupRes] = await Promise.all([
      supabase
        .from('travels_settings')
        .select('*')
        .eq('business_id', businessId)
        .maybeSingle(),
      supabase
        .from('travels_coupons')
        .select('*')
        .eq('business_id', businessId)
        .order('created_at', { ascending: false }),
    ]);

    if (setRes.data) {
      setUpiId(setRes.data.upi_id ?? '');
      setUpiName(setRes.data.upi_name ?? businessName);
      setSupportPhone(setRes.data.support_phone ?? '');
      setInvoiceTerms(setRes.data.invoice_terms ?? '');
    }
    if (coupRes.data) setCoupons(coupRes.data as Coupon[]);
  }

  useEffect(() => {
    void loadAll();
  }, [businessId]);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSaved(false);
    setError('');

    const { error: err } = await supabase.from('travels_settings').upsert({
      business_id: businessId,
      upi_id: upiId.trim() || null,
      upi_name: upiName.trim() || businessName,
      support_phone: supportPhone.trim() || null,
      invoice_terms: invoiceTerms.trim() || null,
      updated_at: new Date().toISOString(),
    });

    setSavingSettings(false);
    if (err) setError(err.message);
    else setSettingsSaved(true);
  }

  async function addCoupon(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) return;

    const { data, error: err } = await supabase
      .from('travels_coupons')
      .insert({
        business_id: businessId,
        code: cleanCode,
        discount_type: discountType,
        discount_value: Number(discountValue) || 0,
        min_amount: Number(minAmount) || 0,
        is_active: true,
      })
      .select()
      .single();

    if (err) return setError(err.message);
    setCoupons((prev) => [data as Coupon, ...prev]);
    setCode('');
  }

  async function toggleCoupon(c: Coupon) {
    const { error: err } = await supabase
      .from('travels_coupons')
      .update({ is_active: !c.is_active })
      .eq('id', c.id);
    if (err) return setError(err.message);
    setCoupons((prev) =>
      prev.map((x) => (x.id === c.id ? { ...x, is_active: !c.is_active } : x))
    );
  }

  async function deleteCoupon(id: string) {
    const { error: err } = await supabase
      .from('travels_coupons')
      .delete()
      .eq('id', id);
    if (err) return setError(err.message);
    setCoupons((prev) => prev.filter((x) => x.id !== id));
  }

  const previewQrUrl = upiId
    ? `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
        `upi://pay?pa=${upiId}&pn=${encodeURIComponent(upiName || businessName)}&cu=INR`
      )}`
    : null;

  return (
    <section className="grid gap-6 lg:grid-cols-2">
      {error && (
        <div className="col-span-full rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* UPI & Invoice Settings */}
      <form
        onSubmit={saveSettings}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h3 className="text-base font-bold">UPI Payment & Invoice Settings</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-slate-500">
              UPI ID (GPay/PhonePe)
            </label>
            <input
              placeholder="e.g. yourname@okicici"
              value={upiId}
              onChange={(e) => {
                setUpiId(e.target.value);
                setSettingsSaved(false);
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">
              Payee Name
            </label>
            <input
              placeholder="Business Name"
              value={upiName}
              onChange={(e) => setUpiName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-500">
            Support / WhatsApp Phone
          </label>
          <input
            placeholder="e.g. 9876543210"
            value={supportPhone}
            onChange={(e) => setSupportPhone(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-500">
            Receipt Terms & Notes
          </label>
          <textarea
            rows={2}
            value={invoiceTerms}
            onChange={(e) => setInvoiceTerms(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
        </div>

        {previewQrUrl && (
          <div className="flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50 p-3">
            <img
              src={previewQrUrl}
              alt="UPI QR Preview"
              className="h-24 w-24 rounded-lg border bg-white p-1"
            />
            <div className="text-xs text-slate-600">
              <div className="font-bold text-slate-900">Live UPI QR Preview</div>
              <p className="mt-1">
                Receipt modal mein balance amount ke saath yeh QR automatically
                generate hoga.
              </p>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={savingSettings}
          className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {savingSettings
            ? 'Saving...'
            : settingsSaved
            ? '✓ Settings Saved'
            : 'Save Payment Settings'}
        </button>
      </form>

      {/* Coupon Codes */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold">Coupon Codes</h3>
        <form onSubmit={addCoupon} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <input
            required
            placeholder="CODE (e.g. SAVE500)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono uppercase sm:col-span-1"
          />
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as 'flat' | 'percent')}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-sm"
          >
            <option value="flat">Flat ₹</option>
            <option value="percent">Percent %</option>
          </select>
          <input
            type="number"
            min="1"
            required
            placeholder="Value"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            + Add
          </button>
        </form>

        <div className="space-y-2">
          {coupons.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            >
              <div>
                <span className="font-mono font-bold text-indigo-700">{c.code}</span>
                <span className="ml-2 text-xs text-slate-500">
                  {c.discount_type === 'flat'
                    ? `₹${c.discount_value} OFF`
                    : `${c.discount_value}% OFF`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleCoupon(c)}
                  className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                    c.is_active
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {c.is_active ? 'Active' : 'Off'}
                </button>
                <button
                  onClick={() => deleteCoupon(c.id)}
                  className="rounded-lg bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-600"
                >
                  Del
                </button>
              </div>
            </div>
          ))}
          {coupons.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
              Abhi koi coupon code nahi hai.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}