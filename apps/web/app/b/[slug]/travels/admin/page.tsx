'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import AdminPackagesTab from '../../../../../components/travels/AdminPackagesTab';
import AdminLeadsTab from '../../../../../components/travels/AdminLeadsTab';
import AdminHotelsTab from '../../../../../components/travels/AdminHotelsTab';
import AdminCouponsSettingsTab from '../../../../../components/travels/AdminCouponsSettingsTab';
import AdminLedgerTab from '../../../../../components/travels/AdminLedgerTab';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type FleetItem = {
  id: string;
  category: 'car' | 'bus';
  model_name: string;
  rate_per_km: number;
  base_fare: number;
  is_active: boolean;
};

type Booking = {
  id: string;
  receipt_no: string;
  fleet_id: string;
  category: 'car' | 'bus';
  vehicle_model: string;
  customer_name: string;
  customer_phone: string;
  pickup_location: string;
  drop_location: string;
  travel_date: string;
  return_date: string | null;
  trip_type: 'one_way' | 'round_trip';
  estimated_km: number;
  estimated_fare: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  payment_status: 'unpaid' | 'advance' | 'paid';
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_reg_no: string | null;
  opening_km: number | null;
  closing_km: number | null;
  advance_paid: number;
  toll_parking_extra: number;
  discount: number;
  final_fare: number | null;
  admin_notes: string | null;
};

type TravelsSettings = {
  upi_id: string | null;
  upi_name: string | null;
  support_phone: string | null;
  invoice_terms: string | null;
};

function getTotalBill(b: Booking) {
  const base =
    b.final_fare != null && b.final_fare > 0
      ? Number(b.final_fare)
      : Number(b.estimated_fare || 0);
  return Math.max(
    0,
    base + Number(b.toll_parking_extra || 0) - Number(b.discount || 0)
  );
}

function getBalance(b: Booking) {
  return Math.max(0, getTotalBill(b) - Number(b.advance_paid || 0));
}

export default function AdminTravelsPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();

  const [business, setBusiness] = useState<{ id: string; name: string } | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [fleet, setFleet] = useState<FleetItem[]>([]);
  const [settings, setSettings] = useState<TravelsSettings | null>(null);
  const [fleetDrafts, setFleetDrafts] = useState<
    Record<string, { rate_per_km: string; base_fare: string; saving?: boolean; saved?: boolean }>
  >({});

 const [tab, setTab] = useState<
  'bookings' | 'fleet' | 'packages' | 'leads' | 'hotels' | 'ledger' | 'settings'
>('bookings');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals
  const [activeReceipt, setActiveReceipt] = useState<Booking | null>(null);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Add Fleet form
  const [newCategory, setNewCategory] = useState<'car' | 'bus'>('car');
  const [newModel, setNewModel] = useState('');
  const [newRate, setNewRate] = useState('14');
  const [newBase, setNewBase] = useState('500');

  function syncDrafts(items: FleetItem[]) {
    const map: typeof fleetDrafts = {};
    for (const f of items) {
      map[f.id] = {
        rate_per_km: String(f.rate_per_km),
        base_fare: String(f.base_fare),
      };
    }
    setFleetDrafts(map);
  }

  async function loadAll() {
    setLoading(true);
    setError('');

    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) {
      router.replace('/login');
      return;
    }

    const { data: biz, error: bizErr } = await supabase
      .from('businesses')
      .select('id, name')
      .eq('slug', slug)
      .maybeSingle();

    if (bizErr || !biz) {
      setError(bizErr?.message || 'Business nahi mila.');
      setLoading(false);
      return;
    }

    // Staff role guard
    const { data: staff } = await supabase
      .from('business_staff')
      .select('role')
      .eq('business_id', biz.id)
      .eq('user_id', authData.user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (!staff) {
      router.replace(`/b/${slug}/travels/book`);
      return;
    }

    setBusiness(biz);

    const [bookRes, fleetRes, setRes] = await Promise.all([
      supabase
        .from('travels_personal_bookings')
        .select('*')
        .eq('business_id', biz.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('travels_fleet')
        .select('*')
        .eq('business_id', biz.id)
        .order('category', { ascending: true }),
      supabase
        .from('travels_settings')
        .select('upi_id, upi_name, support_phone, invoice_terms')
        .eq('business_id', biz.id)
        .maybeSingle(),
    ]);

    if (bookRes.error || fleetRes.error) {
      setError(bookRes.error?.message || fleetRes.error?.message || 'Load failed');
    } else {
      const fleetItems = (fleetRes.data ?? []) as FleetItem[];
      setBookings((bookRes.data ?? []) as Booking[]);
      setFleet(fleetItems);
      syncDrafts(fleetItems);
    }

    if (setRes.data) {
      setSettings(setRes.data as TravelsSettings);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (slug) void loadAll();
  }, [slug, tab]);

  const stats = useMemo(() => {
    const active = bookings.filter((b) => b.status !== 'cancelled');
    return {
      total: bookings.length,
      pending: bookings.filter((b) => b.status === 'pending').length,
      confirmed: bookings.filter((b) => b.status === 'confirmed').length,
      revenue: active.reduce((sum, b) => sum + getTotalBill(b), 0),
      balanceDue: active.reduce((sum, b) => sum + getBalance(b), 0),
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      const matchStatus = statusFilter === 'all' || b.status === statusFilter;
      const matchQuery =
        !q ||
        b.receipt_no.toLowerCase().includes(q) ||
        b.customer_name.toLowerCase().includes(q) ||
        b.customer_phone.toLowerCase().includes(q) ||
        b.vehicle_model.toLowerCase().includes(q) ||
        (b.driver_name ?? '').toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [bookings, search, statusFilter]);

  async function quickUpdateBooking(
    id: string,
    patch: Partial<Pick<Booking, 'status' | 'payment_status'>>
  ) {
    const { error: err } = await supabase
      .from('travels_personal_bookings')
      .update(patch)
      .eq('id', id);

    if (err) return setError(err.message);
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setError('');

    const payload = {
      customer_name: editing.customer_name,
      customer_phone: editing.customer_phone,
      pickup_location: editing.pickup_location,
      drop_location: editing.drop_location,
      travel_date: editing.travel_date,
      trip_type: editing.trip_type,
      estimated_km: Number(editing.estimated_km) || 0,
      estimated_fare: Number(editing.estimated_fare) || 0,
      status: editing.status,
      payment_status: editing.payment_status,
      driver_name: editing.driver_name || null,
      driver_phone: editing.driver_phone || null,
      vehicle_reg_no: editing.vehicle_reg_no || null,
      opening_km:
        editing.opening_km != null && String(editing.opening_km) !== ''
          ? Number(editing.opening_km)
          : null,
      closing_km:
        editing.closing_km != null && String(editing.closing_km) !== ''
          ? Number(editing.closing_km)
          : null,
      advance_paid: Number(editing.advance_paid) || 0,
      toll_parking_extra: Number(editing.toll_parking_extra) || 0,
      discount: Number(editing.discount) || 0,
      final_fare:
        editing.final_fare != null && String(editing.final_fare) !== ''
          ? Number(editing.final_fare)
          : null,
      admin_notes: editing.admin_notes || null,
    };

    const { error: err } = await supabase
      .from('travels_personal_bookings')
      .update(payload)
      .eq('id', editing.id);

    setSavingEdit(false);
    if (err) return setError(err.message);

    setBookings((prev) =>
      prev.map((b) => (b.id === editing.id ? { ...b, ...payload } : b))
    );
    setEditing(null);
  }

  function recalculateEditingFare() {
    if (!editing) return;
    const item = fleet.find((f) => f.id === editing.fleet_id);
    if (!item) return;

    let km = Number(editing.estimated_km) || 0;
    if (
      editing.opening_km != null &&
      editing.closing_km != null &&
      editing.closing_km > editing.opening_km
    ) {
      km = Number(editing.closing_km) - Number(editing.opening_km);
    } else if (editing.trip_type === 'round_trip') {
      km = km * 2;
    }
    const calc = Number(item.base_fare) + km * Number(item.rate_per_km);
    setEditing({ ...editing, final_fare: calc });
  }

  async function handleAddFleet(e: React.FormEvent) {
    e.preventDefault();
    if (!business) return;
    setError('');

    const { data, error: err } = await supabase
      .from('travels_fleet')
      .insert({
        business_id: business.id,
        category: newCategory,
        model_name: newModel,
        rate_per_km: Number(newRate),
        base_fare: Number(newBase),
        is_active: true,
      })
      .select()
      .single();

    if (err) return setError(err.message);
    const created = data as FleetItem;
    setFleet((prev) => [...prev, created]);
    setFleetDrafts((prev) => ({
      ...prev,
      [created.id]: {
        rate_per_km: String(created.rate_per_km),
        base_fare: String(created.base_fare),
      },
    }));
    setNewModel('');
  }

  async function saveFleetRate(item: FleetItem) {
    const draft = fleetDrafts[item.id];
    if (!draft) return;
    const rate = Number(draft.rate_per_km);
    const base = Number(draft.base_fare);
    if (Number.isNaN(rate) || rate < 0 || Number.isNaN(base) || base < 0) {
      setError('Valid rate aur base fare daalein.');
      return;
    }

    setFleetDrafts((prev) => ({
      ...prev,
      [item.id]: { ...draft, saving: true, saved: false },
    }));
    const { error: err } = await supabase
      .from('travels_fleet')
      .update({ rate_per_km: rate, base_fare: base })
      .eq('id', item.id);

    if (err) {
      setError(err.message);
      setFleetDrafts((prev) => ({ ...prev, [item.id]: { ...draft, saving: false } }));
      return;
    }

    setFleet((prev) =>
      prev.map((f) => (f.id === item.id ? { ...f, rate_per_km: rate, base_fare: base } : f))
    );
    setFleetDrafts((prev) => ({
      ...prev,
      [item.id]: {
        rate_per_km: String(rate),
        base_fare: String(base),
        saving: false,
        saved: true,
      },
    }));
  }

  async function toggleFleetActive(item: FleetItem) {
    const { error: err } = await supabase
      .from('travels_fleet')
      .update({ is_active: !item.is_active })
      .eq('id', item.id);

    if (err) return setError(err.message);
    setFleet((prev) =>
      prev.map((f) => (f.id === item.id ? { ...f, is_active: !item.is_active } : f))
    );
  }

  function exportCSV() {
    const headers = [
      'Receipt',
      'Customer',
      'Phone',
      'Vehicle',
      'Pickup',
      'Drop',
      'Date',
      'Status',
      'Payment',
      'Total Bill',
      'Advance',
      'Balance',
      'Driver',
      'Vehicle Reg',
    ];
    const rows = filteredBookings.map((b) => [
      b.receipt_no,
      b.customer_name,
      b.customer_phone,
      b.vehicle_model,
      b.pickup_location,
      b.drop_location,
      b.travel_date,
      b.status,
      b.payment_status,
      getTotalBill(b),
      b.advance_paid || 0,
      getBalance(b),
      b.driver_name || '',
      b.vehicle_reg_no || '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-travels-bookings.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  async function syncBookingToLedger(b: Booking) {
  if (!business) return;
  const amountToRecord =
    b.payment_status === 'paid'
      ? getTotalBill(b)
      : b.payment_status === 'advance'
      ? Number(b.advance_paid || 0)
      : 0;

  if (amountToRecord <= 0) {
    setError('Sync ke liye payment status "Advance" (advance > 0) ya "Paid" hona chahiye.');
    return;
  }

  setError('');
  const { data: existing, error: fetchErr } = await supabase
    .from('travels_ledger')
    .select('id')
    .eq('business_id', business.id)
    .eq('booking_id', b.id)
    .eq('category', 'booking_payment')
    .maybeSingle();

  if (fetchErr) return setError(fetchErr.message);

  const payload = {
    business_id: business.id,
    booking_id: b.id,
    entry_type: 'income' as const,
    category: 'booking_payment',
    party_name: `${b.customer_name} (${b.receipt_no})`,
    amount: amountToRecord,
    payment_mode: 'upi' as const,
    entry_date: b.travel_date || new Date().toISOString().slice(0, 10),
    notes: `${b.vehicle_model} | ${b.pickup_location} → ${b.drop_location} | ${b.payment_status.toUpperCase()}`,
  };

  if (existing?.id) {
    const { error: updErr } = await supabase
      .from('travels_ledger')
      .update(payload)
      .eq('id', existing.id);
    if (updErr) return setError(updErr.message);
  } else {
    const { error: insErr } = await supabase
      .from('travels_ledger')
      .insert(payload);
    if (insErr) return setError(insErr.message);
  }

  alert(`✓ ₹${amountToRecord.toLocaleString('en-IN')} Ledger mein sync ho gaya!`);
}

  function getWhatsAppLink(b: Booking) {
    const clean = b.customer_phone.replace(/\D/g, '');
    const wa = clean.length === 10 ? `91${clean}` : clean;
    const total = getTotalBill(b);
    const bal = getBalance(b);
    const driverLine = b.driver_name
      ? `\nDriver: ${b.driver_name}${b.driver_phone ? ` (${b.driver_phone})` : ''}${
          b.vehicle_reg_no ? ` · ${b.vehicle_reg_no}` : ''
        }`
      : '';
    const upiLine =
      settings?.upi_id && bal > 0
        ? `\nPay Balance via UPI: ${settings.upi_id}`
        : '';
    const text = encodeURIComponent(
      `*${business?.name} - Booking Receipt*\nReceipt: ${b.receipt_no}\nPassenger: ${b.customer_name}\nVehicle: ${b.vehicle_model}\nRoute: ${b.pickup_location} → ${b.drop_location}\nDate: ${b.travel_date}${driverLine}\nTotal Bill: ₹${total.toLocaleString(
        'en-IN'
      )}\nAdvance: ₹${Number(b.advance_paid || 0).toLocaleString(
        'en-IN'
      )}\nBalance Due: ₹${bal.toLocaleString('en-IN')}${upiLine}\nStatus: ${b.status.toUpperCase()}`
    );
    return `https://wa.me/${wa}?text=${text}`;
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading admin dashboard...
      </div>
    );
  }

  const receiptBalance = activeReceipt ? getBalance(activeReceipt) : 0;
  const receiptQrUrl =
    activeReceipt && settings?.upi_id && receiptBalance > 0
      ? `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
          `upi://pay?pa=${settings.upi_id}&pn=${encodeURIComponent(
            settings.upi_name || business?.name || 'Travels'
          )}&am=${receiptBalance}&cu=INR&tn=${encodeURIComponent(activeReceipt.receipt_no)}`
        )}`
      : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div>
            <h1 className="text-lg font-extrabold">
              {business?.name}{' '}
              <span className="font-normal text-slate-400">| Travels Admin</span>
            </h1>
            <p className="text-xs text-slate-500">
              Bookings, Billing, Dispatch, Fleet, Packages, CRM Leads, Hotels & UPI
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`/b/${slug}/travels`}
              className="hidden rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 sm:inline-block"
            >
              Website
            </a>
            <a
              href={`/b/${slug}/travels/book`}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              + Customer View
            </a>
            <button
              onClick={async () => {
                await supabase.auth.signOut();
                router.push('/login');
              }}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase text-slate-500">
              Total Bookings
            </div>
            <div className="mt-1 text-2xl font-extrabold">{stats.total}</div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase text-amber-700">
              Pending
            </div>
            <div className="mt-1 text-2xl font-extrabold text-amber-800">
              {stats.pending}
            </div>
          </div>
          <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase text-blue-700">
              Confirmed
            </div>
            <div className="mt-1 text-2xl font-extrabold text-blue-800">
              {stats.confirmed}
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase text-emerald-700">
              Total Billing
            </div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-800">
              ₹{stats.revenue.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase text-rose-700">
              Balance Due
            </div>
            <div className="mt-1 text-2xl font-extrabold text-rose-800">
              ₹{stats.balanceDue.toLocaleString('en-IN')}
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setTab('bookings')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                tab === 'bookings'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              Bookings ({bookings.length})
            </button>
            <button
              onClick={() => setTab('fleet')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                tab === 'fleet'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              Fleet & Per-KM Rates ({fleet.length})
            </button>
            <button
              onClick={() => setTab('packages')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                tab === 'packages'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              Tour Packages
            </button>
            <button
              onClick={() => setTab('leads')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                tab === 'leads'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              CRM Leads
            </button>
            <button
              onClick={() => setTab('hotels')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                tab === 'hotels'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              Hotels
            </button>
            <button
              onClick={() => setTab('settings')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                tab === 'settings'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              UPI & Coupons
            </button>
            <button
  onClick={() => setTab('ledger')}
  className={`rounded-lg px-4 py-2 text-sm font-semibold ${
    tab === 'ledger' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
  }`}
>
  Ledger
</button>
          </div>

          {tab === 'bookings' && (
            <button
              onClick={exportCSV}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              ⬇ Export CSV
            </button>
          )}
          {tab === 'ledger' && business && <AdminLedgerTab businessId={business.id} />}
        </div>

        {/* Bookings Tab */}
        {tab === 'bookings' && (
          <section className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <input
                placeholder="Search receipt, customer, phone, vehicle, driver..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-indigo-500 sm:w-96"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Receipt</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Vehicle & Route</th>
                    <th className="px-4 py-3">Driver</th>
                    <th className="px-4 py-3">Billing</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBookings.map((b) => {
                    const total = getTotalBill(b);
                    const bal = getBalance(b);
                    return (
                      <tr key={b.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">
                          {b.receipt_no}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold">{b.customer_name}</div>
                          <div className="text-xs text-slate-500">
                            {b.customer_phone}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold">{b.vehicle_model}</div>
                          <div className="text-xs text-slate-500">
                            {b.pickup_location} → {b.drop_location} · {b.travel_date}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {b.driver_name ? (
                            <>
                              <div className="font-semibold text-slate-800">
                                {b.driver_name}
                              </div>
                              <div className="text-slate-500">
                                {b.driver_phone || ''}{' '}
                                {b.vehicle_reg_no ? `· ${b.vehicle_reg_no}` : ''}
                              </div>
                            </>
                          ) : (
                            <span className="text-slate-400">Not assigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="font-bold text-slate-900">
                            ₹{total.toLocaleString('en-IN')}
                          </div>
                          <div
                            className={bal > 0 ? 'text-rose-600' : 'text-emerald-600'}
                          >
                            {bal > 0 ? `Bal: ₹${bal.toLocaleString('en-IN')}` : 'Settled'}
                          </div>
                        </td>
                        <td className="px-4 py-3 space-y-1">
                          <select
                            value={b.status}
                            onChange={(e) =>
                              quickUpdateBooking(b.id, {
                                status: e.target.value as Booking['status'],
                              })
                            }
                            className="block rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                          <select
                            value={b.payment_status}
                            onChange={(e) =>
                              quickUpdateBooking(b.id, {
                                payment_status: e.target
                                  .value as Booking['payment_status'],
                              })
                            }
                            className="block rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                          >
                            <option value="unpaid">Unpaid</option>
                            <option value="advance">Advance</option>
                            <option value="paid">Paid</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              onClick={() => setEditing(b)}
                              className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => setActiveReceipt(b)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100"
                            >
                              Receipt
                            </button>
                            {(b.payment_status === 'advance' || b.payment_status === 'paid') && (
  <button
    onClick={() => syncBookingToLedger(b)}
    className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
    title="Sync payment to Ledger"
  >
    ₹ Ledger
  </button>
)}
                            <a
                              href={getWhatsAppLink(b)}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              WA
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredBookings.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="p-8 text-center text-sm text-slate-500"
                      >
                        Koi matching booking nahi mili.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Fleet Management Tab */}
        {tab === 'fleet' && (
          <section className="grid gap-6 lg:grid-cols-3">
            <form
              onSubmit={handleAddFleet}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1"
            >
              <h3 className="text-base font-bold">Add New Vehicle</h3>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as 'car' | 'bus')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
              >
                <option value="car">Car</option>
                <option value="bus">Bus</option>
              </select>
              <input
                placeholder="Model (e.g. Innova Crysta)"
                value={newModel}
                onChange={(e) => setNewModel(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="1"
                  placeholder="₹/km"
                  value={newRate}
                  onChange={(e) => setNewRate(e.target.value)}
                  required
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Base ₹"
                  value={newBase}
                  onChange={(e) => setNewBase(e.target.value)}
                  required
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                />
              </div>
              <button className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700">
                + Add Vehicle
              </button>
            </form>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
              {fleet.map((f) => {
                const draft = fleetDrafts[f.id] ?? {
                  rate_per_km: String(f.rate_per_km),
                  base_fare: String(f.base_fare),
                };
                return (
                  <div
                    key={f.id}
                    className={`rounded-2xl border p-4 shadow-sm ${
                      f.is_active
                        ? 'border-slate-200 bg-white'
                        : 'border-slate-200 bg-slate-100 opacity-80'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                          {f.category}
                        </span>
                        <div className="mt-1 text-base font-bold">
                          {f.model_name}
                        </div>
                      </div>
                      <button
                        onClick={() => toggleFleetActive(f)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          f.is_active
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {f.is_active ? 'Active' : 'Hidden'}
                      </button>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="text-slate-500">Rate (₹/km)</label>
                        <input
                          type="number"
                          value={draft.rate_per_km}
                          onChange={(e) =>
                            setFleetDrafts((prev) => ({
                              ...prev,
                              [f.id]: {
                                ...draft,
                                rate_per_km: e.target.value,
                                saved: false,
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 font-semibold"
                        />
                      </div>
                      <div>
                        <label className="text-slate-500">Base Fare (₹)</label>
                        <input
                          type="number"
                          value={draft.base_fare}
                          onChange={(e) =>
                            setFleetDrafts((prev) => ({
                              ...prev,
                              [f.id]: {
                                ...draft,
                                base_fare: e.target.value,
                                saved: false,
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 font-semibold"
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => saveFleetRate(f)}
                      disabled={draft.saving}
                      className="mt-3 w-full rounded-lg bg-slate-900 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {draft.saving
                        ? 'Saving...'
                        : draft.saved
                        ? '✓ Rate Saved'
                        : 'Save Fixed Rate'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Tour Packages Tab */}
        {tab === 'packages' && business && (
          <AdminPackagesTab businessId={business.id} />
        )}

        {/* CRM Leads Tab */}
        {tab === 'leads' && business && (
          <AdminLeadsTab businessId={business.id} businessName={business.name} />
        )}

        {/* Hotels Tab */}
        {tab === 'hotels' && business && (
          <AdminHotelsTab businessId={business.id} />
        )}

        {/* UPI & Coupons Tab */}
        {tab === 'settings' && business && (
          <AdminCouponsSettingsTab
            businessId={business.id}
            businessName={business.name}
          />
        )}
      </main>

      {/* Edit / Dispatch / Final Billing Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveEdit}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-extrabold">
                  Edit Booking — {editing.receipt_no}
                </h3>
                <p className="text-xs text-slate-500">{editing.vehicle_model}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100"
              >
                ✕ Close
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={editing.customer_name}
                onChange={(e) =>
                  setEditing({ ...editing, customer_name: e.target.value })
                }
                placeholder="Customer Name"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                value={editing.customer_phone}
                onChange={(e) =>
                  setEditing({ ...editing, customer_phone: e.target.value })
                }
                placeholder="Customer Phone"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                value={editing.pickup_location}
                onChange={(e) =>
                  setEditing({ ...editing, pickup_location: e.target.value })
                }
                placeholder="Pickup"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                value={editing.drop_location}
                onChange={(e) =>
                  setEditing({ ...editing, drop_location: e.target.value })
                }
                placeholder="Drop"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={editing.travel_date}
                onChange={(e) =>
                  setEditing({ ...editing, travel_date: e.target.value })
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={editing.trip_type}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    trip_type: e.target.value as 'one_way' | 'round_trip',
                  })
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="one_way">One Way</option>
                <option value="round_trip">Round Trip</option>
              </select>
            </div>

            <div className="rounded-xl bg-slate-50 p-3">
              <div className="mb-2 text-xs font-bold uppercase text-slate-500">
                Driver & Vehicle Assignment
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  value={editing.driver_name ?? ''}
                  onChange={(e) =>
                    setEditing({ ...editing, driver_name: e.target.value })
                  }
                  placeholder="Driver Name"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                />
                <input
                  value={editing.driver_phone ?? ''}
                  onChange={(e) =>
                    setEditing({ ...editing, driver_phone: e.target.value })
                  }
                  placeholder="Driver Phone"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                />
                <input
                  value={editing.vehicle_reg_no ?? ''}
                  onChange={(e) =>
                    setEditing({ ...editing, vehicle_reg_no: e.target.value })
                  }
                  placeholder="Reg No (MP21-XX-1234)"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-xl bg-indigo-50/60 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-indigo-700">
                  KM & Final Billing
                </span>
                <button
                  type="button"
                  onClick={recalculateEditingFare}
                  className="rounded bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                >
                  Auto-Calc from Rate
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="number"
                  value={editing.opening_km ?? ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      opening_km: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  placeholder="Opening KM"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  value={editing.closing_km ?? ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      closing_km: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  placeholder="Closing KM"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  value={editing.final_fare ?? ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      final_fare: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  placeholder="Final Fare (₹)"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold"
                />
                <input
                  type="number"
                  value={editing.toll_parking_extra ?? 0}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      toll_parking_extra: Number(e.target.value),
                    })
                  }
                  placeholder="Toll/Parking ₹"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  value={editing.discount ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, discount: Number(e.target.value) })
                  }
                  placeholder="Discount ₹"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  value={editing.advance_paid ?? 0}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      advance_paid: Number(e.target.value),
                    })
                  }
                  placeholder="Advance Paid ₹"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="mt-2 text-right text-xs font-bold text-slate-700">
                Net Bill: ₹{getTotalBill(editing).toLocaleString('en-IN')} ·
                Balance Due: ₹{getBalance(editing).toLocaleString('en-IN')}
              </div>
            </div>

            <textarea
              rows={2}
              value={editing.admin_notes ?? ''}
              onChange={(e) =>
                setEditing({ ...editing, admin_notes: e.target.value })
              }
              placeholder="Admin notes (optional)..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Receipt Modal */}
      {activeReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="border-b pb-3">
              <h3 className="text-lg font-extrabold">{business?.name}</h3>
              <p className="font-mono text-xs text-slate-500">
                {activeReceipt.receipt_no}
              </p>
            </div>
            <div className="space-y-1.5 text-sm text-slate-700">
              <p>
                <strong>Customer:</strong> {activeReceipt.customer_name} (
                {activeReceipt.customer_phone})
              </p>
              <p>
                <strong>Vehicle:</strong> {activeReceipt.vehicle_model}{' '}
                {activeReceipt.vehicle_reg_no
                  ? `(${activeReceipt.vehicle_reg_no})`
                  : ''}
              </p>
              <p>
                <strong>Route:</strong> {activeReceipt.pickup_location} →{' '}
                {activeReceipt.drop_location}
              </p>
              <p>
                <strong>Date:</strong> {activeReceipt.travel_date}
              </p>
              {activeReceipt.driver_name && (
                <p>
                  <strong>Driver:</strong> {activeReceipt.driver_name} (
                  {activeReceipt.driver_phone || '—'})
                </p>
              )}
              <div className="space-y-1 border-t pt-2">
                <p className="flex justify-between">
                  <span>Base/Trip Fare</span>
                  <span>
                    ₹
                    {(
                      activeReceipt.final_fare ?? activeReceipt.estimated_fare
                    ).toLocaleString('en-IN')}
                  </span>
                </p>
                <p className="flex justify-between">
                  <span>Toll & Parking</span>
                  <span>
                    ₹
                    {Number(activeReceipt.toll_parking_extra || 0).toLocaleString(
                      'en-IN'
                    )}
                  </span>
                </p>
                <p className="flex justify-between">
                  <span>Discount</span>
                  <span>
                    -₹
                    {Number(activeReceipt.discount || 0).toLocaleString('en-IN')}
                  </span>
                </p>
                <p className="flex justify-between font-bold text-indigo-700">
                  <span>Total Bill</span>
                  <span>
                    ₹{getTotalBill(activeReceipt).toLocaleString('en-IN')}
                  </span>
                </p>
                <p className="flex justify-between text-xs">
                  <span>Advance Paid</span>
                  <span>
                    ₹
                    {Number(activeReceipt.advance_paid || 0).toLocaleString(
                      'en-IN'
                    )}
                  </span>
                </p>
                <p className="flex justify-between font-bold text-rose-600">
                  <span>Balance Due</span>
                  <span>
                    ₹{receiptBalance.toLocaleString('en-IN')}
                  </span>
                </p>
              </div>
            </div>

            {receiptQrUrl && (
              <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                <img
                  src={receiptQrUrl}
                  alt="UPI Payment QR"
                  className="h-36 w-36 rounded-lg border bg-white p-1"
                />
                <div className="mt-1.5 text-xs font-semibold text-slate-800">
                  Scan to Pay ₹{receiptBalance.toLocaleString('en-IN')}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  {settings?.upi_id}
                </div>
              </div>
            )}

            {settings?.invoice_terms && (
              <p className="text-[11px] text-slate-400">{settings.invoice_terms}</p>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => window.print()}
                className="w-1/2 rounded-xl border border-slate-200 py-2 text-sm font-semibold"
              >
                Print
              </button>
              <a
                href={getWhatsAppLink(activeReceipt)}
                target="_blank"
                rel="noreferrer"
                className="w-1/2 rounded-xl bg-emerald-600 py-2 text-center text-sm font-semibold text-white"
              >
                WhatsApp
              </a>
            </div>
            <button
              onClick={() => setActiveReceipt(null)}
              className="w-full rounded-xl bg-slate-900 py-2 text-sm font-semibold text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}