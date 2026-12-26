'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type HotelItem = {
  id: string;
  name: string;
  city: string;
  star_rating: number;
  room_type: string;
  price_per_night: number;
  commission_pct: number;
  amenities: string | null;
  contact_phone: string | null;
  is_active: boolean;
};

const EMPTY_HOTEL = {
  name: '',
  city: '',
  star_rating: 3,
  room_type: 'Deluxe',
  price_per_night: 2500,
  commission_pct: 10,
  amenities: 'Wi-Fi, Breakfast, AC',
  contact_phone: '',
};

export default function AdminHotelsTab({ businessId }: { businessId: string }) {
  const [hotels, setHotels] = useState<HotelItem[]>([]);
  const [form, setForm] = useState(EMPTY_HOTEL);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function loadHotels() {
    const { data, error: err } = await supabase
      .from('travels_hotels')
      .select('*')
      .eq('business_id', businessId)
      .order('created_at', { ascending: false });

    if (err) setError(err.message);
    else setHotels((data ?? []) as HotelItem[]);
  }

  useEffect(() => {
    void loadHotels();
  }, [businessId]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');

    const payload = {
      business_id: businessId,
      name: form.name.trim(),
      city: form.city.trim(),
      star_rating: Number(form.star_rating) || 3,
      room_type: form.room_type.trim() || 'Deluxe',
      price_per_night: Number(form.price_per_night) || 0,
      commission_pct: Number(form.commission_pct) || 0,
      amenities: form.amenities.trim() || null,
      contact_phone: form.contact_phone.trim() || null,
    };

    if (editingId) {
      const { error: err } = await supabase
        .from('travels_hotels')
        .update(payload)
        .eq('id', editingId);
      if (err) setError(err.message);
    } else {
      const { error: err } = await supabase.from('travels_hotels').insert(payload);
      if (err) setError(err.message);
    }

    setSaving(false);
    setForm(EMPTY_HOTEL);
    setEditingId(null);
    await loadHotels();
  }

  function startEdit(h: HotelItem) {
    setEditingId(h.id);
    setForm({
      name: h.name,
      city: h.city,
      star_rating: h.star_rating,
      room_type: h.room_type,
      price_per_night: h.price_per_night,
      commission_pct: h.commission_pct,
      amenities: h.amenities ?? '',
      contact_phone: h.contact_phone ?? '',
    });
  }

  async function toggleActive(h: HotelItem) {
    const { error: err } = await supabase
      .from('travels_hotels')
      .update({ is_active: !h.is_active })
      .eq('id', h.id);
    if (err) setError(err.message);
    else
      setHotels((prev) =>
        prev.map((x) => (x.id === h.id ? { ...x, is_active: !h.is_active } : x))
      );
  }

  async function deleteHotel(id: string) {
    const { error: err } = await supabase.from('travels_hotels').delete().eq('id', id);
    if (err) setError(err.message);
    else setHotels((prev) => prev.filter((x) => x.id !== id));
  }

  return (
    <section className="grid gap-6 lg:grid-cols-3">
      <form
        onSubmit={handleSave}
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">
            {editingId ? 'Edit Hotel' : 'Add Hotel Inventory'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_HOTEL);
              }}
              className="text-xs font-semibold text-slate-500"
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
          placeholder="Hotel Name (e.g. Snow Valley Resort)"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
        />

        <div className="grid grid-cols-2 gap-2">
          <input
            required
            placeholder="City (e.g. Manali)"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
          <select
            value={form.star_rating}
            onChange={(e) => setForm({ ...form, star_rating: Number(e.target.value) })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          >
            {[1, 2, 3, 4, 5].map((s) => (
              <option key={s} value={s}>
                {s} Star
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <input
            placeholder="Room Type"
            value={form.room_type}
            onChange={(e) => setForm({ ...form, room_type: e.target.value })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm"
          />
          <input
            type="number"
            min="0"
            placeholder="₹/Night"
            value={form.price_per_night || ''}
            onChange={(e) => setForm({ ...form, price_per_night: Number(e.target.value) })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm"
          />
          <input
            type="number"
            min="0"
            max="100"
            placeholder="Comm %"
            value={form.commission_pct || ''}
            onChange={(e) => setForm({ ...form, commission_pct: Number(e.target.value) })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm"
          />
        </div>

        <input
          placeholder="Supplier Phone"
          value={form.contact_phone}
          onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
        />
        <input
          placeholder="Amenities (Wi-Fi, Breakfast, Pool)"
          value={form.amenities}
          onChange={(e) => setForm({ ...form, amenities: e.target.value })}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
        />

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? 'Saving...' : editingId ? 'Update Hotel' : '+ Add Hotel'}
        </button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
        {hotels.map((h) => (
          <div
            key={h.id}
            className={`flex flex-col justify-between rounded-2xl border p-4 shadow-sm ${
              h.is_active ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-100 opacity-75'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                  {'★'.repeat(h.star_rating)} · {h.room_type}
                </span>
                <button
                  onClick={() => toggleActive(h)}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                    h.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {h.is_active ? 'Active' : 'Hidden'}
                </button>
              </div>
              <h4 className="mt-2 text-base font-bold text-slate-900">{h.name}</h4>
              <p className="text-xs text-slate-500">
                📍 {h.city} {h.contact_phone ? `· ${h.contact_phone}` : ''}
              </p>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-sm font-extrabold text-indigo-700">
                  ₹{Number(h.price_per_night).toLocaleString('en-IN')}/night
                </span>
                <span className="text-xs font-semibold text-emerald-700">
                  Comm: {h.commission_pct}%
                </span>
              </div>
              {h.amenities && (
                <p className="mt-1.5 text-xs text-slate-400">{h.amenities}</p>
              )}
            </div>

            <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
              <button
                onClick={() => startEdit(h)}
                className="flex-1 rounded-lg bg-slate-100 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                Edit
              </button>
              <button
                onClick={() => deleteHotel(h.id)}
                className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
        {hotels.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Abhi koi hotel add nahi hua hai. Left form se pehla hotel add karein.
          </div>
        )}
      </div>
    </section>
  );
}