'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type TrackedBooking = {
  id: string;
  receipt_no: string;
  category: 'car' | 'bus';
  vehicle_model: string;
  customer_name: string;
  customer_phone: string;
  pickup_location: string;
  drop_location: string;
  travel_date: string;
  trip_type: 'one_way' | 'round_trip';
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  payment_status: 'unpaid' | 'advance' | 'paid';
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_reg_no: string | null;
  estimated_fare: number;
  final_fare: number | null;
  toll_parking_extra: number;
  discount: number;
  advance_paid: number;
  business_name: string;
  upi_id: string | null;
  upi_name: string | null;
  support_phone: string | null;
  invoice_terms: string | null;
};

const STATUS_BADGE: Record<TrackedBooking['status'], string> = {
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-blue-100 text-blue-800',
  completed: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-rose-100 text-rose-800',
};

export default function TrackTravelsBookingPage() {
  const { slug } = useParams<{ slug: string }>();

  const [receiptNo, setReceiptNo] = useState('');
  const [phone, setPhone] = useState('');
  const [booking, setBooking] = useState<TrackedBooking | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');

  async function handleTrack(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setSearched(true);
    setError('');
    setBooking(null);

    const { data, error: err } = await supabase.rpc('track_travels_booking', {
      p_slug: slug,
      p_receipt_no: receiptNo.trim(),
      p_phone: phone.trim(),
    });

    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      setError('Receipt number ya mobile number match nahi hua. Kripya dobara check karein.');
      return;
    }
    setBooking(row as TrackedBooking);
  }

  const baseFare =
    booking?.final_fare != null && Number(booking.final_fare) > 0
      ? Number(booking.final_fare)
      : Number(booking?.estimated_fare || 0);
  const totalBill = booking
    ? Math.max(
        0,
        baseFare +
          Number(booking.toll_parking_extra || 0) -
          Number(booking.discount || 0)
      )
    : 0;
  const balanceDue = booking
    ? Math.max(0, totalBill - Number(booking.advance_paid || 0))
    : 0;

  const qrUrl =
    booking && booking.upi_id && balanceDue > 0
      ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
          `upi://pay?pa=${booking.upi_id}&pn=${encodeURIComponent(
            booking.upi_name || booking.business_name
          )}&am=${balanceDue}&cu=INR&tn=${encodeURIComponent(booking.receipt_no)}`
        )}`
      : null;

  function buildWhatsAppSupportLink() {
    if (!booking) return '#';
    const raw = (booking.support_phone || '').replace(/\D/g, '');
    const wa = raw ? (raw.length === 10 ? `91${raw}` : raw) : '';
    const msg = encodeURIComponent(
      `Namaste ${booking.business_name}, mujhe apni booking (${booking.receipt_no}) ke baare mein jaankari chahiye.`
    );
    return wa ? `https://wa.me/${wa}?text=${msg}` : `https://wa.me/?text=${msg}`;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href={`/b/${slug}/travels`} className="text-base font-extrabold text-indigo-700">
            ← Back to Travels
          </Link>
          <Link
            href={`/b/${slug}/travels/book`}
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            + Book Vehicle
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-extrabold">Track Your Booking</h1>
          <p className="mt-1 text-sm text-slate-500">
            Receipt number aur registered mobile number daal kar status, driver details, aur UPI balance check karein.
          </p>

          <form onSubmit={handleTrack} className="mt-5 grid gap-3 sm:grid-cols-3">
            <input
              required
              placeholder="Receipt No (e.g. TRV-2026-001)"
              value={receiptNo}
              onChange={(e) => setReceiptNo(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono uppercase outline-none focus:border-indigo-500"
            />
            <input
              required
              placeholder="Mobile Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {loading ? 'Searching...' : 'Track Booking'}
            </button>
          </form>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}
        </div>

        {booking && (
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="font-mono text-xs text-slate-500">{booking.receipt_no}</div>
                  <h2 className="text-xl font-extrabold">{booking.business_name}</h2>
                  <p className="text-sm text-slate-600">
                    {booking.vehicle_model} ·{' '}
                    <span className="capitalize">{booking.trip_type.replace('_', ' ')}</span>
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                    STATUS_BADGE[booking.status]
                  }`}
                >
                  {booking.status}
                </span>
              </div>

              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-xs text-slate-400">Passenger</div>
                  <div className="font-semibold">{booking.customer_name}</div>
                  <div className="text-xs text-slate-500">{booking.customer_phone}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-xs text-slate-400">Travel Date</div>
                  <div className="font-semibold">{booking.travel_date}</div>
                  <div className="text-xs text-slate-500">
                    {booking.pickup_location} → {booking.drop_location}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                <div className="text-xs font-bold uppercase text-indigo-700">
                  Driver & Vehicle Dispatch
                </div>
                {booking.driver_name ? (
                  <div className="mt-1.5 text-sm text-slate-800">
                    <span className="font-bold">{booking.driver_name}</span>
                    {booking.driver_phone ? ` · 📞 ${booking.driver_phone}` : ''}
                    {booking.vehicle_reg_no ? ` · 🚘 ${booking.vehicle_reg_no}` : ''}
                  </div>
                ) : (
                  <div className="mt-1.5 text-sm text-slate-500">
                    Driver abhi assign hona baaki hai. Confirmation ke baad yahan update hoga.
                  </div>
                )}
              </div>

              <div className="space-y-1.5 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Base / Trip Fare</span>
                  <span className="font-semibold">₹{baseFare.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Toll & Parking</span>
                  <span>₹{Number(booking.toll_parking_extra || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Discount</span>
                  <span>-₹{Number(booking.discount || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between border-t pt-2 font-bold text-slate-900">
                  <span>Total Bill</span>
                  <span>₹{totalBill.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Advance Paid</span>
                  <span>₹{Number(booking.advance_paid || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-rose-600">
                  <span>Balance Due</span>
                  <span>₹{balanceDue.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {booking.invoice_terms && (
                <p className="text-xs text-slate-400">{booking.invoice_terms}</p>
              )}
            </div>

            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:col-span-1">
              <h3 className="text-sm font-bold uppercase text-slate-500">Payment & Support</h3>

              {qrUrl ? (
                <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
                  <img
                    src={qrUrl}
                    alt="UPI Payment QR"
                    className="h-40 w-40 rounded-lg border bg-white p-1.5"
                  />
                  <div className="mt-2 text-xs font-bold text-slate-900">
                    Scan to Pay ₹{balanceDue.toLocaleString('en-IN')}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">{booking.upi_id}</div>
                </div>
              ) : (
                <div className="rounded-xl bg-emerald-50 p-4 text-center text-xs font-semibold text-emerald-700">
                  {balanceDue === 0
                    ? 'Payment Settled — Koi balance baaki nahi hai.'
                    : 'UPI QR abhi configure nahi hua hai. Kripya support se sampark karein.'}
                </div>
              )}

              <button
                onClick={() => window.print()}
                className="w-full rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Print Receipt
              </button>

              <a
                href={buildWhatsAppSupportLink()}
                target="_blank"
                rel="noreferrer"
                className="block w-full rounded-xl bg-emerald-600 py-2.5 text-center text-xs font-bold text-white hover:bg-emerald-700"
              >
                WhatsApp Support
              </a>
            </div>
          </div>
        )}

        {searched && !booking && !error && null}
      </main>
    </div>
  );
}