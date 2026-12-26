'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type LedgerEntry = {
  id: string;
  entry_type: 'income' | 'expense';
  category: string;
  party_name: string;
  amount: number;
  payment_mode: 'cash' | 'upi' | 'bank' | 'card';
  entry_date: string;
  notes: string | null;
};

const CATEGORIES = [
  { value: 'booking_payment', label: 'Booking Payment (Income)' },
  { value: 'fuel', label: 'Fuel / Diesel' },
  { value: 'driver_bhatta', label: 'Driver Bhatta' },
  { value: 'driver_salary', label: 'Driver Salary' },
  { value: 'toll_parking', label: 'Toll / Parking' },
  { value: 'hotel_payout', label: 'Hotel Payout' },
  { value: 'vendor_payout', label: 'Vendor Payout' },
  { value: 'maintenance', label: 'Vehicle Maintenance' },
  { value: 'other', label: 'Other' },
];

export default function AdminLedgerTab({ businessId }: { businessId: string }) {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Form state
  const [entryType, setEntryType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState('fuel');
  const [partyName, setPartyName] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<'cash' | 'upi' | 'bank' | 'card'>('upi');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  async function loadLedger() {
    const { data, error: err } = await supabase
      .from('travels_ledger')
      .select('*')
      .eq('business_id', businessId)
      .order('entry_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (err) setError(err.message);
    else setEntries((data ?? []) as LedgerEntry[]);
  }

  useEffect(() => {
    void loadLedger();
  }, [businessId]);

  const totals = useMemo(() => {
    const income = entries
      .filter((e) => e.entry_type === 'income')
      .reduce((sum, e) => sum + Number(e.amount), 0);
    const expense = entries
      .filter((e) => e.entry_type === 'expense')
      .reduce((sum, e) => sum + Number(e.amount), 0);
    return { income, expense, net: income - expense };
  }, [entries]);

  const filtered = useMemo(
    () => (filter === 'all' ? entries : entries.filter((e) => e.entry_type === filter)),
    [entries, filter]
  );

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');

    const { data, error: err } = await supabase
      .from('travels_ledger')
      .insert({
        business_id: businessId,
        entry_type: entryType,
        category,
        party_name: partyName.trim(),
        amount: Number(amount),
        payment_mode: paymentMode,
        entry_date: entryDate,
        notes: notes.trim() || null,
      })
      .select()
      .single();

    setSaving(false);
    if (err) return setError(err.message);

    setEntries((prev) => [data as LedgerEntry, ...prev]);
    setPartyName('');
    setAmount('');
    setNotes('');
  }

  async function deleteEntry(id: string) {
    const { error: err } = await supabase.from('travels_ledger').delete().eq('id', id);
    if (err) return setError(err.message);
    setEntries((prev) => prev.filter((x) => x.id !== id));
  }

  return (
    <section className="space-y-6">
      {error && (
        <div className="rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-xs font-semibold uppercase text-emerald-700">Total Income</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-800">
            ₹{totals.income.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
          <div className="text-xs font-semibold uppercase text-rose-700">Total Expense</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-800">
            ₹{totals.expense.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
          <div className="text-xs font-semibold uppercase text-indigo-700">Net Profit</div>
          <div className="mt-1 text-2xl font-extrabold text-indigo-800">
            ₹{totals.net.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Add Entry Form */}
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1"
        >
          <h3 className="text-base font-bold">Add Ledger Entry</h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setEntryType('income');
                setCategory('booking_payment');
              }}
              className={`rounded-xl py-2 text-xs font-bold ${
                entryType === 'income'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              + Income
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryType('expense');
                setCategory('fuel');
              }}
              className={`rounded-xl py-2 text-xs font-bold ${
                entryType === 'expense'
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              - Expense
            </button>
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <input
            required
            placeholder="Party / Driver / Hotel / Vendor Name"
            value={partyName}
            onChange={(e) => setPartyName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="1"
              required
              placeholder="Amount ₹"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
            <select
              value={paymentMode}
              onChange={(e) =>
                setPaymentMode(e.target.value as LedgerEntry['payment_mode'])
              }
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="bank">Bank Transfer</option>
              <option value="card">Card</option>
            </select>
          </div>

          <input
            type="date"
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Notes (optional)..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Entry'}
          </button>
        </form>

        {/* Entries Table */}
        <div className="space-y-3 lg:col-span-2">
          <div className="flex gap-2">
            {(['all', 'income', 'expense'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
                  filter === f
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Party</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs text-slate-500">{e.entry_date}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{e.party_name}</div>
                      {e.notes && <div className="text-xs text-slate-400">{e.notes}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-slate-600">
                      {e.category.replace('_', ' ')} · {e.payment_mode.toUpperCase()}
                    </td>
                    <td
                      className={`px-4 py-3 font-bold ${
                        e.entry_type === 'income' ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {e.entry_type === 'income' ? '+' : '-'}₹
                      {Number(e.amount).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => deleteEntry(e.id)}
                        className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                      >
                        Del
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-sm text-slate-500">
                      Abhi koi ledger entry nahi hai.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}