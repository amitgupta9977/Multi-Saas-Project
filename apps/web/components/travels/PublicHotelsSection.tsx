'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type PublicHotel = {
  id: string;
  name: string;
  city: string;
  star_rating: number;
  room_type: string;
  price_per_night: number;
  amenities: string | null;
};

export default function PublicHotelsSection({
  businessId,
  businessName,
  supportPhone,
}: {
  businessId: string;
  businessName: string;
  supportPhone?: string | null;
}) {
  const [hotels, setHotels] = useState<PublicHotel[]>([]);
  const [cityFilter, setCityFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('travels_hotels')
        .select('id, name, city, star_rating, room_type, price_per_night, amenities')
        .eq('business_id', businessId)
        .eq('is_active', true)
        .order('price_per_night', { ascending: true });

      setHotels((data ?? []) as PublicHotel[]);
      setLoading(false);
    }
    void load();
  }, [businessId]);

  const cities = Array.from(new Set(hotels.map((h) => h.city))).sort();
  const filtered =
    cityFilter === 'all' ? hotels : hotels.filter((h) => h.city === cityFilter);

  function getWaEnquiryLink(h: PublicHotel) {
    const raw = (supportPhone || '').replace(/\D/g, '');
    const wa = raw ? (raw.length === 10 ? `91${raw}` : raw) : '';
    const msg = encodeURIComponent(
      `Namaste ${businessName}, mujhe hotel booking ki jaankari chahiye:\n\n🏨 *${h.name}* (${h.city})\n🛏 Room: ${h.room_type}\n💰 Rate: ₹${Number(
        h.price_per_night
      ).toLocaleString('en-IN')}/night\n\nKripya availability aur best offer batayein.`
    );
    return wa ? `https://wa.me/${wa}?text=${msg}` : `https://wa.me/?text=${msg}`;
  }

  if (loading || hotels.length === 0) return null;

  return (
    <section id="hotels" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Verified Stays
          </span>
          <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Partner Hotels & Resorts
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Best room rates aur direct booking support humari team ke saath.
          </p>
        </div>

        {cities.length > 1 && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setCityFilter('all')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                cityFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              All Cities
            </button>
            {cities.map((c) => (
              <button
                key={c}
                onClick={() => setCityFilter(c)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  cityFilter === c
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((h) => (
          <div
            key={h.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                  {'★'.repeat(h.star_rating)}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  {h.room_type}
                </span>
              </div>

              <h3 className="mt-3 text-lg font-extrabold text-slate-900">{h.name}</h3>
              <p className="text-xs font-medium text-slate-500">📍 {h.city}</p>

              {h.amenities && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {h.amenities
                    .split(',')
                    .map((a) => a.trim())
                    .filter(Boolean)
                    .map((a) => (
                      <span
                        key={a}
                        className="rounded-md bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600 border border-slate-100"
                      >
                        {a}
                      </span>
                    ))}
                </div>
              )}
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <div>
                <div className="text-xs text-slate-400">Starting at</div>
                <div className="text-lg font-extrabold text-indigo-700">
                  ₹{Number(h.price_per_night).toLocaleString('en-IN')}
                  <span className="text-xs font-normal text-slate-500">/night</span>
                </div>
              </div>

              <a
                href={getWaEnquiryLink(h)}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Enquire on WA
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}