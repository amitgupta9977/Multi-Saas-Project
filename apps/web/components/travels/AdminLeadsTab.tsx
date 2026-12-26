'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Lead = {
  id: string;
  customer_name: string;
  customer_phone: string;
  destination: string | null;
  travel_date: string | null;
  adults: number;
  children: number;
  message: string | null;
  status: 'new' | 'interested' | 'converted' | 'lost';
  follow_up_date: string | null;
  admin_notes: string | null;
  created_at: string;
};

export default function AdminLeadsTab({
  businessId,
  businessName,
}: {
  businessId: string;
  businessName: string;
}) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');

  async function loadLeads() {
    const { data, error: err } = await supabase
      .from('travels_leads')
      .select('*')
      .eq('business_id', businessId)
      .order('created_at', { ascending: false });

    if (err) setError(err.message);
    else setLeads((data ?? []) as Lead[]);
  }

  useEffect(() => {
    void loadLeads();
  }, [businessId]);

  const filtered = useMemo(
    () => (filter === 'all' ? leads : leads.filter((l) => l.status === filter)),
    [leads, filter]
  );

  async function updateLead(id: string, patch: Partial<Lead>) {
    const { error: err } = await supabase.from('travels_leads').update(patch).eq('id', id);
    if (err) setError(err.message);
    else setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }

  function waLink(l: Lead) {
    const clean = l.customer_phone.replace(/\D/g, '');
    const wa = clean.length === 10 ? `91${clean}` : clean;
    const text = encodeURIComponent(
      `Namaste ${l.customer_name} ji, ${businessName} se aapki ${l.destination || 'travel'} enquiry ke regarding baat kar rahe hain. Kya hum aapke liye best package quote share karein?`
    );
    return `https://wa.me/${wa}?text=${text}`;
  }

  return (
    <section className="space-y-4">
      {error && (
        <div className="rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</div>
      )}

      <div className="flex flex-wrap gap-2">
        {['all', 'new', 'interested', 'converted', 'lost'].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
              filter === s
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {s} ({s === 'all' ? leads.length : leads.filter((l) => l.status === s).length})
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Trip Details</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Follow-Up</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{l.customer_name}</div>
                  <div className="text-xs text-slate-500">{l.customer_phone}</div>
                </td>
                <td className="px-4 py-3 text-xs">
                  <div className="font-semibold">{l.destination || 'General Enquiry'}</div>
                  <div className="text-slate-500">
                    {l.travel_date || 'Flexible'} · {l.adults}A / {l.children}C
                  </div>
                  {l.message && <div className="mt-1 italic text-slate-400">&ldquo;{l.message}&rdquo;</div>}
                </td>
                <td className="px-4 py-3">
                  <select
                    value={l.status}
                    onChange={(e) => updateLead(l.id, { status: e.target.value as Lead['status'] })}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                  >
                    <option value="new">New</option>
                    <option value="interested">Interested</option>
                    <option value="converted">Converted</option>
                    <option value="lost">Lost</option>
                  </select>
                </td>
                <td className="px-4 py-3">
                  <input
                    type="date"
                    value={l.follow_up_date ?? ''}
                    onChange={(e) =>
                      updateLead(l.id, { follow_up_date: e.target.value || null })
                    }
                    className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                  />
                </td>
                <td className="px-4 py-3">
                  <a
                    href={waLink(l)}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    WhatsApp
                  </a>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-sm text-slate-500">
                  Is status mein koi lead nahi hai.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}