'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type PackageItem = {
  id: string;
  title: string;
  slug: string;
  category: string;
  destination: string;
  duration_days: number;
  duration_nights: number;
  price_adult: number;
  price_child: number;
  discounted_price: number | null;
  summary: string | null;
  inclusions: string | null;
  exclusions: string | null;
  is_featured: boolean;
  is_active: boolean;
};

const EMPTY_FORM = {
  title: '',
  category: 'domestic',
  destination: '',
  duration_days: 3,
  duration_nights: 2,
  price_adult: 0,
  price_child: 0,
  discounted_price: '',
  summary: '',
  inclusions: '',
  exclusions: '',
  is_featured: false,
};

export default function AdminPackagesTab({ businessId }: { businessId: string }) {
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function loadPackages() {
    const { data, error: err } = await supabase
      .from('travels_packages')
      .select('*')
      .eq('business_id', businessId)
      .order('created_at', { ascending: false });

    if (err) setError(err.message);
    else setPackages((data ?? []) as PackageItem[]);
  }

  useEffect(() => {
    void loadPackages();
  }, [businessId]);

  function makeSlug(title: string) {
    return title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');

    const payload = {
      business_id: businessId,
      title: form.title.trim(),
      slug: editingId ? undefined : `${makeSlug(form.title)}-${Math.floor(100 + Math.random() * 900)}`,
      category: form.category,
      destination: form.destination.trim(),
      duration_days: Number(form.duration_days) || 1,
      duration_nights: Number(form.duration_nights) || 0,
      price_adult: Number(form.price_adult) || 0,
      price_child: Number(form.price_child) || 0,
      discounted_price: form.discounted_price ? Number(form.discounted_price) : null,
      summary: form.summary.trim() || null,
      inclusions: form.inclusions.trim() || null,
      exclusions: form.exclusions.trim() || null,
      is_featured: form.is_featured,
    };

    if (editingId) {
      delete payload.slug;
      const { error: err } = await supabase
        .from('travels_packages')
        .update(payload)
        .eq('id', editingId);
      if (err) setError(err.message);
    } else {
      const { error: err } = await supabase.from('travels_packages').insert(payload);
      if (err) setError(err.message);
    }

    setSaving(false);
    setForm(EMPTY_FORM);
    setEditingId(null);
    await loadPackages();
  }

  function startEdit(p: PackageItem) {
    setEditingId(p.id);
    setForm({
      title: p.title,
      category: p.category,
      destination: p.destination,
      duration_days: p.duration_days,
      duration_nights: p.duration_nights,
      price_adult: p.price_adult,
      price_child: p.price_child,
      discounted_price: p.discounted_price ? String(p.discounted_price) : '',
      summary: p.summary ?? '',
      inclusions: p.inclusions ?? '',
      exclusions: p.exclusions ?? '',
      is_featured: p.is_featured,
    });
  }

  async function toggleActive(p: PackageItem) {
    const { error: err } = await supabase
      .from('travels_packages')
      .update({ is_active: !p.is_active })
      .eq('id', p.id);
    if (err) setError(err.message);
    else setPackages((prev) => prev.map((x) => (x.id === p.id ? { ...x, is_active: !p.is_active } : x)));
  }

  async function deletePackage(id: string) {
    if (!confirm('Yeh package delete karna hai?')) return;
    const { error: err } = await supabase.from('travels_packages').delete().eq('id', id);
    if (err) setError(err.message);
    else setPackages((prev) => prev.filter((x) => x.id !== id));
  }

  return (
    <section className="grid gap-6 lg:grid-cols-3">
      {/* Add / Edit Form */}
      <form
        onSubmit={handleSave}
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">
            {editingId ? 'Edit Package' : 'Add Tour Package'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>
        )}

        <input
          required
          placeholder="Package Title (e.g. Goa 4D/3N)"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
        />

        <div className="grid grid-cols-2 gap-2">
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          >
            <option value="domestic">Domestic</option>
            <option value="international">International</option>
            <option value="honeymoon">Honeymoon</option>
            <option value="family">Family</option>
            <option value="group">Group</option>
            <option value="corporate">Corporate</option>
          </select>
          <input
            required
            placeholder="Destination"
            value={form.destination}
            onChange={(e) => setForm({ ...form, destination: e.target.value })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="1"
            placeholder="Days"
            value={form.duration_days}
            onChange={(e) => setForm({ ...form, duration_days: Number(e.target.value) })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min="0"
            placeholder="Nights"
            value={form.duration_nights}
            onChange={(e) => setForm({ ...form, duration_nights: Number(e.target.value) })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <input
            type="number"
            required
            placeholder="Adult ₹"
            value={form.price_adult || ''}
            onChange={(e) => setForm({ ...form, price_adult: Number(e.target.value) })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Child ₹"
            value={form.price_child || ''}
            onChange={(e) => setForm({ ...form, price_child: Number(e.target.value) })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Offer ₹"
            value={form.discounted_price}
            onChange={(e) => setForm({ ...form, discounted_price: e.target.value })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm"
          />
        </div>

        <textarea
          rows={2}
          placeholder="Short summary..."
          value={form.summary}
          onChange={(e) => setForm({ ...form, summary: e.target.value })}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
        />
        <input
          placeholder="Inclusions (comma separated)"
          value={form.inclusions}
          onChange={(e) => setForm({ ...form, inclusions: e.target.value })}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
        />
        <input
          placeholder="Exclusions (comma separated)"
          value={form.exclusions}
          onChange={(e) => setForm({ ...form, exclusions: e.target.value })}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
        />

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <input
            type="checkbox"
            checked={form.is_featured}
            onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
          />
          Featured on Homepage
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? 'Saving...' : editingId ? 'Update Package' : '+ Create Package'}
        </button>
      </form>

      {/* List */}
      <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
        {packages.map((p) => (
          <div
            key={p.id}
            className={`flex flex-col justify-between rounded-2xl border p-4 shadow-sm ${
              p.is_active ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-100 opacity-75'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                  {p.category} {p.is_featured ? '• ★' : ''}
                </span>
                <button
                  onClick={() => toggleActive(p)}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                    p.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {p.is_active ? 'Active' : 'Hidden'}
                </button>
              </div>
              <h4 className="mt-2 text-base font-bold text-slate-900">{p.title}</h4>
              <p className="text-xs text-slate-500">
                📍 {p.destination} · {p.duration_days}D/{p.duration_nights}N
              </p>
              <div className="mt-2 text-sm font-extrabold text-indigo-700">
                ₹{(p.discounted_price ?? p.price_adult).toLocaleString('en-IN')}
                {p.discounted_price && (
                  <span className="ml-2 text-xs font-normal text-slate-400 line-through">
                    ₹{p.price_adult.toLocaleString('en-IN')}
                  </span>
                )}
              </div>
            </div>
            <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
              <button
                onClick={() => startEdit(p)}
                className="flex-1 rounded-lg bg-slate-100 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                Edit
              </button>
              <button
                onClick={() => deletePackage(p.id)}
                className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
        {packages.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Abhi koi package nahi hai. Left form se pehla package add karein.
          </div>
        )}
      </div>
    </section>
  );
}