'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type ItineraryDay = {
  day: number;
  title: string;
  details: string;
};

type PackageDetail = {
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
  itinerary: ItineraryDay[] | null;
};

export default function PackageDetailPage() {
  const { slug, pkgSlug } = useParams<{ slug: string; pkgSlug: string }>();

  const [business, setBusiness] = useState<{ id: string; name: string } | null>(null);
  const [pkg, setPkg] = useState<PackageDetail | null>(null);
  const [loading, setLoading] = useState(true);

  // Quick Enquiry form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [adults, setAdults] = useState('2');
  const [children, setChildren] = useState('0');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data: biz } = await supabase
        .from('businesses')
        .select('id, name')
        .eq('slug', slug)
        .maybeSingle();

      if (!biz) {
        setLoading(false);
        return;
      }
      setBusiness(biz);

      const { data: pkgData } = await supabase
        .from('travels_packages')
        .select('*')
        .eq('business_id', biz.id)
        .eq('slug', pkgSlug)
        .maybeSingle();

      setPkg((pkgData as PackageDetail) ?? null);
      setLoading(false);
    }
    if (slug && pkgSlug) void load();
  }, [slug, pkgSlug]);

  async function handleEnquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!business || !pkg) return;
    setSubmitting(true);
    setError('');

    const { error: err } = await supabase.from('travels_leads').insert({
      business_id: business.id,
      package_id: pkg.id,
      customer_name: name.trim(),
      customer_phone: phone.trim(),
      destination: pkg.destination,
      travel_date: travelDate || null,
      adults: Number(adults) || 2,
      children: Number(children) || 0,
      message: message.trim() || `Enquiry for ${pkg.title}`,
    });

    setSubmitting(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSubmitted(true);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading package details...
      </div>
    );
  }

  if (!pkg) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 p-6 text-center">
        <h1 className="text-xl font-bold text-slate-900">Package nahi mila</h1>
        <Link
          href={`/b/${slug}/travels`}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          ← Back to Packages
        </Link>
      </div>
    );
  }

  const inclusions = (pkg.inclusions ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const exclusions = (pkg.exclusions ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const itinerary = Array.isArray(pkg.itinerary) ? pkg.itinerary : [];
  const effectivePrice = pkg.discounted_price ?? pkg.price_adult;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link
            href={`/b/${slug}/travels`}
            className="text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            ← All Packages
          </Link>
          <span className="text-sm font-extrabold text-indigo-700">
            {business?.name}
          </span>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="bg-gradient-to-br from-slate-900 via-indigo-900 to-indigo-700 px-4 py-10 text-white sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white/15 px-3 py-1 uppercase">
              {pkg.category}
            </span>
            <span className="rounded-full bg-amber-400 px-3 py-1 text-slate-950">
              {pkg.duration_days} Days / {pkg.duration_nights} Nights
            </span>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">{pkg.title}</h1>
          <p className="mt-1 text-sm text-indigo-100">📍 {pkg.destination}</p>
        </div>
      </section>

      {/* Main Content */}
      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-3 sm:px-6">
        {/* Left: Overview, Itinerary, Inclusions/Exclusions */}
        <div className="space-y-6 lg:col-span-2">
          {pkg.summary && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold">Overview</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {pkg.summary}
              </p>
            </section>
          )}

          {/* Day-wise Itinerary */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold">Day-Wise Itinerary</h2>
            {itinerary.length > 0 ? (
              <div className="mt-4 space-y-4">
                {itinerary.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex gap-4 border-l-2 border-indigo-200 pl-4"
                  >
                    <div className="shrink-0">
                      <span className="inline-block rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-extrabold text-indigo-700">
                        Day {item.day ?? idx + 1}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        {item.details}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                Customized day-wise itinerary booking/enquiry ke saath share ki jayegi.
              </p>
            )}
          </section>

          {/* Inclusions & Exclusions */}
          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
              <h3 className="text-sm font-bold text-emerald-800">✓ Inclusions</h3>
              <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
                {inclusions.length > 0 ? (
                  inclusions.map((inc, i) => <li key={i}>• {inc}</li>)
                ) : (
                  <li className="text-slate-400">Details on enquiry</li>
                )}
              </ul>
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5">
              <h3 className="text-sm font-bold text-rose-800">✕ Exclusions</h3>
              <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
                {exclusions.length > 0 ? (
                  exclusions.map((exc, i) => <li key={i}>• {exc}</li>)
                ) : (
                  <li className="text-slate-400">Details on enquiry</li>
                )}
              </ul>
            </div>
          </section>
        </div>

        {/* Right: Sticky Pricing & Enquiry Box */}
        <aside className="lg:col-span-1">
          <div className="sticky top-20 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div>
              <div className="text-xs font-semibold uppercase text-slate-400">
                Per Adult Starting Price
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-indigo-700">
                  ₹{Number(effectivePrice).toLocaleString('en-IN')}
                </span>
                {pkg.discounted_price && (
                  <span className="text-sm text-slate-400 line-through">
                    ₹{Number(pkg.price_adult).toLocaleString('en-IN')}
                  </span>
                )}
              </div>
              {pkg.price_child > 0 && (
                <div className="mt-1 text-xs text-slate-500">
                  Child Price: ₹{Number(pkg.price_child).toLocaleString('en-IN')}
                </div>
              )}
            </div>

            <hr className="border-slate-100" />

            {submitted ? (
              <div className="rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-700">
                Thank you! Aapki enquiry receive ho gayi hai. Hamari team jald hi
                best quote ke saath call/WhatsApp karegi.
              </div>
            ) : (
              <form onSubmit={handleEnquiry} className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Get Free Quote / Book
                </h3>
                {error && (
                  <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </div>
                )}
                <input
                  required
                  placeholder="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
                />
                <input
                  required
                  placeholder="WhatsApp / Mobile Number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
                />
                <input
                  type="date"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">
                      Adults
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={adults}
                      onChange={(e) => setAdults(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">
                      Children
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={children}
                      onChange={(e) => setChildren(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  placeholder="Pickup city ya koi special request..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Send Enquiry'}
                </button>
              </form>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}