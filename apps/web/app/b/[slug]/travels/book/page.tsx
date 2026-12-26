'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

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
};

type Booking = {
  id: string;
  receipt_no: string;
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
  created_at: string;
};

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  confirmed: 'bg-blue-100 text-blue-800 border-blue-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  cancelled: 'bg-rose-100 text-rose-800 border-rose-200',
};

export default function CustomerTravelsBookPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();

  const [business, setBusiness] = useState<{ id: string; name: string } | null>(null);
  const [userId, setUserId] = useState<string>('');
  const [isStaff, setIsStaff] = useState(false);
  const [fleet, setFleet] = useState<FleetItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Form state
  const [category, setCategory] = useState<'car' | 'bus'>('car');
  const [selectedFleetId, setSelectedFleetId] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [pickup, setPickup] = useState('');
  const [drop, setDrop] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [tripType, setTripType] = useState<'one_way' | 'round_trip'>('one_way');
  const [estimatedKm, setEstimatedKm] = useState('100');
  const [submitting, setSubmitting] = useState(false);

  const [activeReceipt, setActiveReceipt] = useState<Booking | null>(null);

  async function init() {
    setLoading(true);
    setError('');

    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) {
      router.push('/login');
      return;
    }
    setUserId(authData.user.id);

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
    setBusiness(biz);

    const [fleetRes, bookRes, staffRes] = await Promise.all([
      supabase
        .from('travels_fleet')
        .select('id, category, model_name, rate_per_km, base_fare')
        .eq('business_id', biz.id)
        .eq('is_active', true)
        .order('rate_per_km', { ascending: true }),
      supabase
        .from('travels_personal_bookings')
        .select('*')
        .eq('business_id', biz.id)
        .eq('user_id', authData.user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('business_staff')
        .select('role')
        .eq('business_id', biz.id)
        .eq('user_id', authData.user.id)
        .eq('is_active', true)
        .maybeSingle(),
    ]);

    if (fleetRes.error || bookRes.error) {
      setError(fleetRes.error?.message || bookRes.error?.message || 'Load failed');
      setLoading(false);
      return;
    }

    setIsStaff(Boolean(staffRes.data));
    const fleetList = (fleetRes.data ?? []) as FleetItem[];
    setFleet(fleetList);
    setBookings((bookRes.data ?? []) as Booking[]);

    const firstCar = fleetList.find((f) => f.category === 'car') ?? fleetList[0];
    if (firstCar) {
      setCategory(firstCar.category);
      setSelectedFleetId(firstCar.id);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (slug) init();
  }, [slug]);

  const filteredFleet = useMemo(
    () => fleet.filter((f) => f.category === category),
    [fleet, category]
  );

  const selectedVehicle = useMemo(
    () => fleet.find((f) => f.id === selectedFleetId) || filteredFleet[0],
    [fleet, selectedFleetId, filteredFleet]
  );

  const distanceTotal = useMemo(() => {
    const km = Number(estimatedKm) || 0;
    return tripType === 'round_trip' ? km * 2 : km;
  }, [estimatedKm, tripType]);

  const liveFare = useMemo(() => {
    if (!selectedVehicle) return 0;
    return selectedVehicle.base_fare + distanceTotal * selectedVehicle.rate_per_km;
  }, [selectedVehicle, distanceTotal]);

  function handleCategorySwitch(cat: 'car' | 'bus') {
    setCategory(cat);
    const first = fleet.find((f) => f.category === cat);
    setSelectedFleetId(first?.id || '');
  }

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    if (!business || !selectedVehicle || !userId) return;
    setSubmitting(true);
    setError('');

    const receiptNo = `TRV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const { data, error: insErr } = await supabase
      .from('travels_personal_bookings')
      .insert({
        receipt_no: receiptNo,
        business_id: business.id,
        user_id: userId,
        fleet_id: selectedVehicle.id,
        category: selectedVehicle.category,
        vehicle_model: selectedVehicle.model_name,
        customer_name: customerName,
        customer_phone: customerPhone,
        pickup_location: pickup,
        drop_location: drop,
        travel_date: travelDate,
        return_date: tripType === 'round_trip' && returnDate ? returnDate : null,
        trip_type: tripType,
        estimated_km: Number(estimatedKm) || 0,
        estimated_fare: liveFare,
      })
      .select()
      .single();

    setSubmitting(false);

    if (insErr) {
      setError(insErr.message);
      return;
    }

    const newBooking = data as Booking;
    setBookings((prev) => [newBooking, ...prev]);
    setActiveReceipt(newBooking);
    setPickup('');
    setDrop('');
  }

  function getWhatsAppLink(b: Booking) {
    const clean = b.customer_phone.replace(/\D/g, '');
    const wa = clean.length === 10 ? `91${clean}` : clean;
    const text = encodeURIComponent(
      `*${business?.name} - Booking Receipt*\nReceipt: ${b.receipt_no}\nVehicle: ${b.vehicle_model} (${b.category.toUpperCase()})\nRoute: ${b.pickup_location} → ${b.drop_location}\nDate: ${b.travel_date} (${b.trip_type.replace('_', ' ')})\nEst. Fare: ₹${b.estimated_fare.toLocaleString('en-IN')}\nStatus: ${b.status.toUpperCase()}`
    );
    return `https://wa.me/${wa}?text=${text}`;
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading booking panel...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm">
              {category === 'car' ? '🚗' : '🚌'}
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight sm:text-lg">
                {business?.name}
              </h1>
              <p className="text-xs text-slate-500">Personal Car & Bus Booking</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isStaff && (
              <a
                href={`/b/${slug}/travels/admin`}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Admin Panel
              </a>
            )}
            <button
              onClick={async () => {
                await supabase.auth.signOut();
                router.push('/login');
              }}
              className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {/* Hero Banner */}
        <section className="rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-slate-900 p-6 text-white shadow-lg sm:p-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl space-y-2">
              <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
                Instant Receipt • WhatsApp Ready
              </span>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Book a Personal Car or Bus in seconds
              </h2>
              <p className="text-sm text-indigo-100">
                Choose from Swift, Bolero, Ertiga ya Bus — transparent ₹/km fare aur live booking history.
              </p>
            </div>

            {/* Category Segmented Toggle */}
            <div className="inline-flex rounded-xl bg-white/10 p-1.5 backdrop-blur">
              <button
                type="button"
                onClick={() => handleCategorySwitch('car')}
                className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition ${
                  category === 'car'
                    ? 'bg-white text-indigo-700 shadow'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                🚗 Car Book
              </button>
              <button
                type="button"
                onClick={() => handleCategorySwitch('bus')}
                className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition ${
                  category === 'bus'
                    ? 'bg-white text-indigo-700 shadow'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                🚌 Bus Book
              </button>
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left 2 Columns: Fleet + Form */}
          <div className="space-y-6 lg:col-span-2">
            {/* Fleet Selection */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                  1. Select {category === 'car' ? 'Car' : 'Bus'}
                </h3>
                <span className="text-xs text-slate-500">
                  {filteredFleet.length} options available
                </span>
              </div>

              {filteredFleet.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                  Abhi is category mein koi active gaadi nahi hai.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  {filteredFleet.map((v) => {
                    const active = selectedVehicle?.id === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedFleetId(v.id)}
                        className={`group rounded-2xl border p-4 text-left transition ${
                          active
                            ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/20 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-2xl">{v.category === 'car' ? '🚘' : '🚍'}</span>
                          {active && (
                            <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                              Selected
                            </span>
                          )}
                        </div>
                        <div className="mt-3 text-base font-bold text-slate-900">
                          {v.model_name}
                        </div>
                        <div className="mt-1 text-xs font-medium text-slate-600">
                          ₹{v.rate_per_km}/km · Base ₹{v.base_fare}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Trip Form */}
            <form
              id="booking-form"
              onSubmit={handleBook}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-slate-500">
                2. Trip & Passenger Details
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Full Name
                  </label>
                  <input
                    placeholder="e.g. Amit Gupta"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Mobile Number
                  </label>
                  <input
                    placeholder="10-digit WhatsApp number"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Pickup Location
                  </label>
                  <input
                    placeholder="e.g. Katni"
                    value={pickup}
                    onChange={(e) => setPickup(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Drop Location
                  </label>
                  <input
                    placeholder="e.g. Jabalpur"
                    value={drop}
                    onChange={(e) => setDrop(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Trip Type
                  </label>
                  <select
                    value={tripType}
                    onChange={(e) => setTripType(e.target.value as 'one_way' | 'round_trip')}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white"
                  >
                    <option value="one_way">One Way</option>
                    <option value="round_trip">Round Trip (2x KM)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Approx One-Way Distance (km)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={estimatedKm}
                    onChange={(e) => setEstimatedKm(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Travel Date
                  </label>
                  <input
                    type="date"
                    value={travelDate}
                    onChange={(e) => setTravelDate(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                {tripType === 'round_trip' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Return Date
                    </label>
                    <input
                      type="date"
                      value={returnDate}
                      onChange={(e) => setReturnDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white"
                    />
                  </div>
                )}
              </div>
            </form>
          </div>

          {/* Right Column: Sticky Fare Summary */}
          <aside className="lg:col-span-1">
            <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Fare Summary
              </h3>
              <div className="mt-4 space-y-3 border-b border-slate-100 pb-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Vehicle</span>
                  <span className="font-semibold text-slate-900">
                    {selectedVehicle?.model_name ?? '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Base Fare</span>
                  <span className="font-medium">₹{selectedVehicle?.base_fare ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    Distance ({distanceTotal} km × ₹{selectedVehicle?.rate_per_km ?? 0})
                  </span>
                  <span className="font-medium">
                    ₹{(distanceTotal * (selectedVehicle?.rate_per_km ?? 0)).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <span className="text-sm font-medium text-slate-600">Estimated Total</span>
                <span className="text-2xl font-extrabold text-indigo-700">
                  ₹{liveFare.toLocaleString('en-IN')}
                </span>
              </div>
              <button
                type="submit"
                form="booking-form"
                disabled={submitting || !selectedVehicle}
                className="mt-5 w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {submitting ? 'Confirming...' : 'Confirm Personal Booking'}
              </button>
              <p className="mt-3 text-center text-[11px] text-slate-400">
                Toll & parking extra as actuals. Instant receipt generate hogi.
              </p>
            </div>
          </aside>
        </div>

        {/* Booking History */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">My Booking History</h2>
            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {bookings.length}
            </span>
          </div>

          {bookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              Abhi koi booking nahi hai. Upar se pehli personal booking karein!
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-xs text-slate-400">{b.receipt_no}</div>
                      <div className="mt-0.5 text-base font-bold text-slate-900">
                        {b.vehicle_model}
                      </div>
                      <div className="mt-1 text-sm text-slate-600">
                        {b.pickup_location} → {b.drop_location}
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        STATUS_STYLE[b.status] ?? 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                    <div className="text-slate-600">
                      {b.travel_date} · <strong className="text-slate-900">₹{b.estimated_fare.toLocaleString('en-IN')}</strong>
                    </div>
                    <button
                      onClick={() => setActiveReceipt(b)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                      View Receipt
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Receipt Modal */}
      {activeReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">{business?.name}</h3>
                <p className="font-mono text-xs text-slate-500">
                  Receipt: {activeReceipt.receipt_no}
                </p>
              </div>
              <button
                onClick={() => setActiveReceipt(null)}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100"
              >
                ✕ Close
              </button>
            </div>
            <div className="mt-4 space-y-2 text-sm text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-500">Passenger</span>
                <span className="font-semibold">{activeReceipt.customer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Phone</span>
                <span>{activeReceipt.customer_phone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Vehicle</span>
                <span className="font-semibold">{activeReceipt.vehicle_model}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Route</span>
                <span>
                  {activeReceipt.pickup_location} → {activeReceipt.drop_location}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date & Type</span>
                <span>
                  {activeReceipt.travel_date} ({activeReceipt.trip_type.replace('_', ' ')})
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base">
                <span className="font-bold">Est. Fare</span>
                <span className="font-extrabold text-indigo-700">
                  ₹{activeReceipt.estimated_fare.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
            <div className="mt-6 flex gap-2.5">
              <button
                onClick={() => window.print()}
                className="w-1/2 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                🖨 Print
              </button>
              <a
                href={getWhatsAppLink(activeReceipt)}
                target="_blank"
                rel="noreferrer"
                className="w-1/2 rounded-xl bg-emerald-600 py-2.5 text-center text-sm font-semibold text-white hover:bg-emerald-700"
              >
                WhatsApp Share
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}