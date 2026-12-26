'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import PublicHotelsSection from '../../../../components/travels/PublicHotelsSection';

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
  discounted_price: number | null;
  summary: string | null;
  inclusions: string | null;
  exclusions: string | null;
  is_featured: boolean;
};

export default function TravelsPublicHomePage() {
  const { slug } = useParams<{ slug: string }>();
  const [business, setBusiness] = useState<{ id: string; name: string } | null>(null);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Inquiry Modal
  const [selectedPkg, setSelectedPkg] = useState<PackageItem | null>(null);
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadDate, setLeadDate] = useState('');
  const [leadAdults, setLeadAdults] = useState('2');
  const [leadMessage, setLeadMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    async function load() {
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

      const { data: pkgs } = await supabase
        .from('travels_packages')
        .select('*')
        .eq('business_id', biz.id)
        .eq('is_active', true)
        .order('is_featured', { ascending: false });

      setPackages((pkgs ?? []) as PackageItem[]);
      setLoading(false);
    }
    if (slug) void load();
  }, [slug]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages.filter((p) => {
      const matchCat = category === 'all' || p.category === category;
      const matchQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.destination.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [packages, category, search]);

  async function submitLead(e: React.FormEvent) {
    e.preventDefault();
    if (!business) return;
    setSubmitting(true);
    setSuccessMsg('');

    const { error } = await supabase.from('travels_leads').insert({
      business_id: business.id,
      package_id: selectedPkg?.id ?? null,
      customer_name: leadName,
      customer_phone: leadPhone,
      destination: selectedPkg?.destination ?? null,
      travel_date: leadDate || null,
      adults: Number(leadAdults) || 2,
      message: leadMessage || null,
    });

    setSubmitting(false);
    if (!error) {
      setSuccessMsg('Enquiry submit ho gayi! Hamari team jald hi aapse contact karegi.');
      setLeadName('');
      setLeadPhone('');
      setLeadMessage('');
      setTimeout(() => {
        setSelectedPkg(null);
        setSuccessMsg('');
      }, 2000);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="text-lg font-extrabold text-indigo-700">
            {business?.name ?? 'Travels'}
          </div>
          <nav className="flex items-center gap-3 text-sm font-semibold">
            <a href="#packages" className="hidden text-slate-600 hover:text-slate-900 sm:inline">
              Packages
            </a>
            <Link
              href={`/b/${slug}/travels/book`}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Book Car / Bus
            </Link>
            <a href="#hotels" className="hidden text-slate-600 hover:text-slate-900 sm:inline">
              Hotels
            </a>
            <Link
              href={`/b/${slug}/travels/track`}
              className="hidden text-slate-600 hover:text-slate-900 sm:inline"
            >
              Track Booking
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs hover:bg-slate-100"
            >
              Login
            </Link>

          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-gradient-to-br from-slate-900 via-indigo-900 to-indigo-700 px-4 py-16 text-white sm:px-6">
        <div className="mx-auto max-w-4xl text-center">
          <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            Personal Cabs • Tempo Traveller • Tour Packages
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Explore India with {business?.name}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-indigo-100 sm:text-base">
            Best tour packages, instant personal Car/Bus booking, aur 24/7 WhatsApp support.
          </p>
          <div className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:flex-row">
            <input
              placeholder="Search destination (e.g. Shimla, Ujjain, Goa)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 rounded-xl bg-white px-4 py-3 text-sm text-slate-900 outline-none"
            />
            <Link
              href={`/b/${slug}/travels/book`}
              className="rounded-xl bg-amber-400 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300"
            >
              Book Vehicle →
            </Link>
          </div>
        </div>
      </section>

      {/* Packages Section */}
      <main id="packages" className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-2xl font-extrabold">Tour Packages</h2>
          <div className="flex flex-wrap gap-2">
            {['all', 'domestic', 'international', 'honeymoon', 'family', 'group'].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${category === cat
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>


        <div className="grid gap-6 md:grid-cols-3">
          {filtered.map((pkg) => (
            <div
              key={pkg.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                    {pkg.category}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {pkg.duration_days}D / {pkg.duration_nights}N
                  </span>
                </div>
                <Link
                  href={`/b/${slug}/travels/packages/${pkg.slug}`}
                  className="mt-3 block text-lg font-bold text-slate-900 hover:text-indigo-700"
                >
                  {pkg.title}
                </Link>
                <p className="text-xs font-medium text-slate-500">📍 {pkg.destination}</p>
                {pkg.summary && (
                  <p className="mt-3 text-sm text-slate-600">{pkg.summary}</p>
                )}
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4">
                <div className="flex items-end justify-between">
                  <div>
                    <div className="text-[11px] text-slate-400">Starting from</div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-extrabold text-indigo-700">
                        ₹{(pkg.discounted_price ?? pkg.price_adult).toLocaleString('en-IN')}
                      </span>
                      {pkg.discounted_price && (
                        <span className="text-xs text-slate-400 line-through">
                          ₹{pkg.price_adult.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedPkg(pkg)}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    Enquire Now
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
      {business && (
        <PublicHotelsSection
          businessId={business.id}
          businessName={business.name}
        />
      )}

      {/* Inquiry Modal */}
      {selectedPkg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={submitLead}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-extrabold">{selectedPkg.title}</h3>
                <p className="text-xs text-slate-500">{selectedPkg.destination}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPkg(null)}
                className="text-xs font-semibold text-slate-500"
              >
                ✕
              </button>
            </div>

            {successMsg ? (
              <div className="rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-700">
                {successMsg}
              </div>
            ) : (
              <>
                <input
                  required
                  placeholder="Your Name"
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Mobile / WhatsApp Number"
                  value={leadPhone}
                  onChange={(e) => setLeadPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={leadDate}
                    onChange={(e) => setLeadDate(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min="1"
                    placeholder="Adults"
                    value={leadAdults}
                    onChange={(e) => setLeadAdults(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Any special request or pickup city..."
                  value={leadMessage}
                  onChange={(e) => setLeadMessage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  {submitting ? 'Sending...' : 'Send Free Enquiry'}
                </button>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
}