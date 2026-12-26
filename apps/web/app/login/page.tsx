'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type BusinessRef = {
  slug: string;
  business_type: string;
};

type StaffRow = {
  role: string;
  businesses: BusinessRef | BusinessRef[] | null;
};

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function redirectAfterLogin(userId: string) {
    const { data: staff, error: staffError } = await supabase
      .from('business_staff')
      .select('role, businesses(slug, business_type)')
      .eq('user_id', userId)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle<StaffRow>();

    if (staffError) {
      setError(staffError.message);
      return;
    }

    if (staff?.businesses) {
      const biz = Array.isArray(staff.businesses)
        ? staff.businesses[0]
        : staff.businesses;

      if (biz?.slug) {
        if (biz.business_type === 'travels') {
          router.replace(`/b/${biz.slug}/travels/admin`);
          return;
        }
        if (biz.business_type === 'cafe') {
          router.replace(`/b/${biz.slug}/cafe`);
          return;
        }
        router.replace(`/b/${biz.slug}/inventory`);
        return;
      }
    }

    router.replace('/b/sharma-cafe/travels/book');
  }

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active || !data.session?.user) return;
      void redirectAfterLogin(data.session.user.id);
    });

    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError(signInError.message);
      setLoading(false);
      return;
    }

    if (!data.user) {
      setError('User session nahi mila.');
      setLoading(false);
      return;
    }

    await redirectAfterLogin(data.user.id);
    setLoading(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <form
        onSubmit={handleLogin}
        className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Biz OS — Login</h1>
          <p className="text-sm text-slate-500">
            Staff/Owner admin panel ya customer booking mein sign in karein.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-600">Email</label>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-600">Password</label>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
        >
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
    </main>
  );
}