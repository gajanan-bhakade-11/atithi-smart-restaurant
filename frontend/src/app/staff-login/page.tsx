'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Lock, UtensilsCrossed, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

function StaffLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next');
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const user = await login(identifier, password);
      if (nextPath) {
        router.push(nextPath);
      } else if (user.roleName === 'KITCHEN_STAFF') {
        router.push('/kitchen');
      } else if (
        ['SUPER_ADMIN', 'RESTAURANT_ADMIN', 'MANAGER'].includes(user.roleName)
      ) {
        router.push('/admin');
      } else {
        router.push('/');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-20">
      <div className="rounded-3xl border border-burgundy-800/15 bg-cream-50 p-8 shadow-md space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-burgundy-900 text-gold-400">
            <UtensilsCrossed className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold text-burgundy-950">
            Atithi Staff Portal
          </h1>
          <p className="mt-1 text-xs text-ink-500">
            Sign in for Restaurant Admin Dashboard or Kitchen Display System access.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">
              Staff Email or Phone
            </label>
            <input
              required
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g., admin@atithi.local"
              className="w-full rounded-xl border border-burgundy-800/20 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">
              Password
            </label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-xl border border-burgundy-800/20 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-700 focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-burgundy-800 py-3 text-sm font-bold text-cream-50 hover:bg-burgundy-900 disabled:opacity-50"
          >
            <Lock className="h-4 w-4 text-gold-400" />
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div className="rounded-xl border border-burgundy-800/10 bg-cream-100 p-3 text-[11px] text-ink-600">
          Seed accounts created for initial setup: <code>admin@atithi.local</code> (Admin) and{' '}
          <code>kitchen@atithi.local</code> (Kitchen). Refer to <code>ADMIN_SETUP.md</code> for setup passwords and rotation steps.
        </div>

        <div className="text-center">
          <Link href="/" className="text-xs font-semibold text-burgundy-800 hover:underline">
            ← Back to Customer Website
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function StaffLoginPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm">Loading login...</div>}>
      <StaffLoginContent />
    </Suspense>
  );
}
