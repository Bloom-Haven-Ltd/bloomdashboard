'use client';

/**
 * Authentication + session provider — backend-native JWT auth.
 *
 * Security model:
 * - Identity and role ALWAYS come from backend session validation
 *   (`POST /auth/admin-login` at login, `GET /users/me` on refresh).
 *   localStorage holds a session-ID handle and short-lived access token.
 * - Any 401 anywhere in the app triggers the single session-expired path:
 *   teardown → redirect to /login. Registered with the API client below.
 * - Client-side `isAdmin` is UX state; the backend re-authorizes every
 *   request.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  api,
  registerSessionExpiredHandler,
  registerSessionIdProvider,
  registerTokenProvider,
} from '@/lib/api/client';
import { ApiError } from '@/lib/api/error';
import { sessionResponseSchema, type SessionResponseDto } from '@/lib/api/schemas';
import {
  clearSessionId,
  readAccessToken,
  readSessionId,
  writeAccessToken,
  writeSession,
} from '@/lib/auth/sessionStorage';
import { createPermissionChecker, type CheckPermission } from '@/lib/permissions';
import type { UserBrief } from '@/types/api';

interface AuthState {
  /** Backend-validated admin identity. */
  adminUser: UserBrief | null;
  /** Resolved admin role for the RBAC layer. */
  role: 'ADMIN' | null;
  /** Permission checker bound to the session role. */
  can: CheckPermission;
  /** True until the first auth resolution completes. */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Client-side admin check for UI gating only — never authorization. */
  isAdmin: boolean;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

const USERS_ME_TIMEOUT_MS = 15_000;

/**
 * Validates the backend session for the current access token.
 * Returns the admin identity when valid, otherwise null (signed out).
 */
async function validateBackendSession(): Promise<UserBrief | null> {
  const sessionId = readSessionId();
  const token = readAccessToken();
  if (!sessionId || !token) return null;

  try {
    const data = await api.get<unknown>('/users/me', {
      headers: { 'X-Session-ID': sessionId, Authorization: `Bearer ${token}` },
      timeoutMs: USERS_ME_TIMEOUT_MS,
      skipAuthTeardown: true,
    });
    if (
      data &&
      typeof data === 'object' &&
      'role' in data &&
      (data as { role: unknown }).role === 'admin' &&
      'id' in data &&
      'email' in data
    ) {
      return data as UserBrief;
    }
    return null;
  } catch {
    return null;
  }
}

function parseSessionResponse(raw: unknown): SessionResponseDto {
  const result = sessionResponseSchema.safeParse(raw);
  if (!result.success) {
    throw new ApiError('VALIDATION_ERROR', 'Sign-in succeeded but the session response was invalid.');
  }
  return result.data;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [adminUser, setAdminUser] = useState<UserBrief | null>(null);
  const [loading, setLoading] = useState(true);

  const teardown = useCallback(() => {
    clearSessionId();
    setAdminUser(null);
  }, []);

  // ---------------------------------------------------------------------------
  // Wire the single 401 path: teardown + redirect (registered once).
  // ---------------------------------------------------------------------------
  useEffect(() => {
    registerSessionIdProvider(readSessionId);
    registerTokenProvider(async () => readAccessToken());

    registerSessionExpiredHandler(() => {
      teardown();
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        window.location.assign('/login?reason=session_expired');
      }
    });
  }, [teardown]);

  // ---------------------------------------------------------------------------
  // Initial session validation on mount
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;

    async function validate() {
      const validated = await validateBackendSession();
      if (cancelled) return;
      if (validated) {
        setAdminUser(validated);
      } else {
        // No valid session — clean up stale storage
        clearSessionId();
      }
      setLoading(false);
    }

    validate();
    return () => { cancelled = true; };
  }, []);

  // ---------------------------------------------------------------------------
  // Token refresh — refresh the access token periodically
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!adminUser) return;

    // Refresh 2 minutes before the 30-minute expiry
    const REFRESH_INTERVAL_MS = 28 * 60 * 1000;

    const interval = setInterval(async () => {
      try {
        const sessionId = readSessionId();
        const token = readAccessToken();
        if (!sessionId || !token) return;

        const data = await api.post<{ access_token: string }>('/auth/admin-refresh', undefined, {
          headers: { 'X-Session-ID': sessionId, Authorization: `Bearer ${token}` },
          skipAuthTeardown: true,
        });
        if (data?.access_token) {
          writeAccessToken(data.access_token);
        }
      } catch {
        // Refresh failed — the next API call will trigger session expiry if needed.
      }
    }, REFRESH_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [adminUser]);

  // ---------------------------------------------------------------------------
  // Sign in
  // ---------------------------------------------------------------------------
  const signIn = useCallback(async (email: string, password: string) => {
    const raw = await api.post<unknown>(
      '/auth/admin-login',
      { email, password },
      {
        timeoutMs: 65_000,
        skipAuthTeardown: true,
      },
    );
    const session = parseSessionResponse(raw);

    if (session.user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 'Web access is restricted to administrators.');
    }

    writeSession(session.session_id, session.access_token ?? '');
    setAdminUser(session.user);
  }, []);

  const logout = useCallback(async () => {
    const sessionId = readSessionId();
    const token = readAccessToken();
    if (sessionId && token) {
      await api
        .delete('/auth/session', {
          headers: { 'X-Session-ID': sessionId, Authorization: `Bearer ${token}` },
          skipAuthTeardown: true,
        })
        .catch(() => undefined);
    }
    teardown();
  }, [teardown]);

  const can = useMemo<CheckPermission>(() => createPermissionChecker('ADMIN'), []);

  const value = useMemo<AuthState>(
    () => ({
      adminUser,
      role: adminUser ? 'ADMIN' : null,
      can: adminUser ? can : () => false,
      loading,
      signIn,
      logout,
      isAdmin: adminUser?.role === 'admin',
    }),
    [adminUser, loading, signIn, logout, can],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

/** Convenience hook for permission UX. */
export function usePermissions(): { can: CheckPermission; isAdmin: boolean } {
  const { can, isAdmin } = useAuth();
  return { can, isAdmin };
}
