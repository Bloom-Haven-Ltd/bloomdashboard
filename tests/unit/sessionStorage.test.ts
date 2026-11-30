import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearSessionId,
  readAccessToken,
  readSessionId,
  writeAccessToken,
  writeSession,
  writeSessionId,
  SESSION_HINT_COOKIE,
} from '@/lib/auth/sessionStorage';

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

describe('session storage', () => {
  beforeEach(() => {
    localStorage.clear();
    document.cookie = `${SESSION_HINT_COOKIE}=; path=/; max-age=0`;
  });

  it('round-trips the session id under the namespaced key', () => {
    expect(readSessionId()).toBeNull();
    writeSessionId('abc-123');
    expect(readSessionId()).toBe('abc-123');
  });

  it('sets the PII-free hint cookie on write (middleware presence check)', () => {
    writeSessionId('abc-123');
    expect(getCookie(SESSION_HINT_COOKIE)).toBe('1');
  });

  it('clears the session id, access token, and hint cookie atomically', () => {
    writeSession('abc-123', 'token-xyz');
    clearSessionId();
    expect(readSessionId()).toBeNull();
    expect(readAccessToken()).toBeNull();
    expect(getCookie(SESSION_HINT_COOKIE)).toBeNull();
  });

  it('stores and reads the access token', () => {
    expect(readAccessToken()).toBeNull();
    writeSession('abc-123', 'token-xyz');
    expect(readAccessToken()).toBe('token-xyz');
  });

  it('updates access token independently via writeAccessToken', () => {
    writeSession('abc-123', 'token-1');
    writeAccessToken('token-2');
    expect(readAccessToken()).toBe('token-2');
    expect(readSessionId()).toBe('abc-123');
  });
});
