'use client';

/**
 * Administrator sign-in.
 *
 * Security behavior:
 * - Errors are generic (no user enumeration) and never echo raw exception text.
 * - The password field uses autocomplete="current-password"; the form disables
 *   double submission.
 * - Failed sign-ins are audited server-side by the backend session endpoint;
 *   no credentials or emails are logged client-side.
 */

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/providers/AuthProvider';
import { ApiError } from '@/lib/api/error';
import { env } from '@/lib/config/env';

const CONSOLE_HIGHLIGHTS = [
  'Role-gated administrator authentication',
  'Provider verification & clinical operations',
  'Audited sessions & platform oversight',
] as const;

export default function LoginPage() {
  const { signIn, isAdmin, loading } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState(false);

  // Already signed in as a validated admin → straight to the console.
  useEffect(() => {
    if (!loading && isAdmin) {
      router.replace('/dashboard');
    }
  }, [loading, isAdmin, router]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email address and password.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
      router.replace('/dashboard');
    } catch (cause) {
      const apiError = ApiError.from(cause);
      if (process.env.NODE_ENV !== 'production') {
        console.warn('Sign-in failed:', apiError.code);
      }
      // Generic copy: never leak whether the account exists (§62).
      if (apiError.code === 'FORBIDDEN') {
        setError('This account does not have administrator access.');
      } else if (apiError.code === 'TIMEOUT') {
        setError('The server took too long to respond (it may be waking up). Please try again.');
      } else if (apiError.code === 'NETWORK_ERROR') {
        setError('Unable to reach the server. Check your connection and try again.');
      } else {
        setError('Sign-in failed. Check your credentials and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = () => {
    if (!email.trim()) {
      setError('Enter your email address first, then press "Forgot password".');
      return;
    }
    setError(null);
    // Password reset is initiated from the mobile/backend flow; the dashboard
    // deliberately does not implement credential flows beyond sign-in.
    setResetNotice(true);
    setTimeout(() => setResetNotice(false), 6000);
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Left Brand Panel */}
      <aside className="relative hidden w-[48%] flex-col justify-between overflow-hidden bg-[#003B3B] p-12 text-white lg:flex xl:p-16">
        <Image
          src="/images/login-bg.png"
          alt=""
          fill
          sizes="48vw"
          className="object-cover object-center opacity-25 mix-blend-luminosity"
          priority
        />
        {/* Layered atmospheric teal + warm amber accents */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#002D2D]/95 via-[#004848]/85 to-[#005F5F]/80"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#FDA521]/15 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-[#008080]/30 blur-3xl"
        />

        {/* Top Brand Lockup */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 backdrop-blur-sm">
              <Image
                src="/web-trans.png"
                alt="Bloom Haven Health"
                width={24}
                height={24}
                className="h-6 w-6 object-contain"
              />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-white">
                Bloom Haven
              </span>
              <span className="ml-2 inline-flex items-center rounded-full border border-[#FDA521]/30 bg-[#FDA521]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FDA521]">
                Admin
              </span>
            </div>
          </div>
        </div>

        {/* Center Editorial Hero */}
        <div className="relative z-10 my-auto max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-xs font-medium text-white/85 backdrop-blur-sm">
            <ShieldCheck className="h-3.5 w-3.5 text-[#FDA521]" aria-hidden />
            Enterprise Operations Console
          </div>

          <div className="space-y-3">
            <h2 className="text-3xl font-bold leading-[1.18] tracking-tight text-white xl:text-[2.15rem]">
              Clinical &amp; platform oversight, unified.
            </h2>
            <p className="text-sm leading-relaxed text-white/70">
              Manage provider verifications, patient care workflows, financial settlements, and daily wellness content from one secure workspace.
            </p>
          </div>

          <ul className="space-y-2.5 pt-2">
            {CONSOLE_HIGHLIGHTS.map((item) => (
              <li
                key={item}
                className="flex items-center gap-2.5 text-xs font-medium text-white/85"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FDA521]" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Bottom Footer */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-6 text-xs text-white/55">
          <span>Bloom Haven Health</span>
          <span>Authorized Personnel Only</span>
        </div>
      </aside>

      {/* Right Sign-In Panel */}
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[420px]">
          {/* Mobile Brand Header */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <ShieldCheck className="h-5 w-5" aria-hidden />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold tracking-tight text-foreground">
                Bloom Haven
              </span>
              <span className="rounded-full bg-primary-subtle px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                Admin
              </span>
            </div>
          </div>

          {/* Card */}
          <div className="rounded-2xl border border-border bg-surface p-7 shadow-[var(--shadow-md)] sm:p-9">
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Welcome back
              </h1>
              <p className="mt-1.5 text-sm text-foreground-muted">
                Sign in with your administrator credentials to continue.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-lg border border-danger/25 bg-danger-subtle px-3.5 py-3 text-sm font-medium text-danger"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>{error}</span>
              </div>
            )}

            {resetNotice && (
              <div
                role="status"
                className="mb-5 flex items-start gap-2.5 rounded-lg border border-primary/25 bg-primary-subtle px-3.5 py-3 text-sm font-medium text-primary"
              >
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  Password recovery is handled by the platform team. Contact your administrator if you lost access.
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4.5" noValidate>
              <Input
                label="Email address"
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@bloomhaven.health"
                leadingIcon={<Mail className="h-4 w-4" aria-hidden />}
                required
              />

              <div>
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  leadingIcon={<Lock className="h-4 w-4" aria-hidden />}
                  trailingElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="rounded-md p-1 text-foreground-subtle transition-colors hover:bg-surface-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden />
                      )}
                    </button>
                  }
                  required
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-xs font-semibold text-primary transition-colors hover:text-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
                  >
                    Forgot password?
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className="mt-2 w-full"
                isLoading={submitting}
                disabled={submitting}
              >
                {submitting ? 'Signing in…' : 'Sign in to console'}
                {!submitting && <ArrowRight className="h-4 w-4" aria-hidden />}
              </Button>
            </form>
          </div>

          <p className="mt-6 text-center text-xs text-foreground-subtle">
            Protected by role-based access control · v{env.appVersion}
          </p>
        </div>
      </main>
    </div>
  );
}
