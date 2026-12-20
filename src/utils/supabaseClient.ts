import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function sanitizeEnvValue(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafePublicKey(value: string): boolean {
  return Boolean(value) && !/^sb_secret_/i.test(value);
}

function createSafeSupabaseClient(url: string, key: string): SupabaseClient | null {
  if (!url || !key || !isValidHttpUrl(url) || !isSafePublicKey(key)) {
    return null;
  }
  try {
    return createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch {
    return null;
  }
}

const envSupabaseUrl = sanitizeEnvValue(import.meta.env.VITE_SUPABASE_URL);
const envSupabaseKey = sanitizeEnvValue(
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
);

export let supabase: SupabaseClient | null = createSafeSupabaseClient(
  envSupabaseUrl,
  envSupabaseKey
);
export let isSupabaseConfigured = supabase !== null;

let initPromise: Promise<boolean> | null = null;

/**
 * Ensures Supabase is initialized either from build-time VITE_* variables
 * or at runtime from Vercel's /api/config endpoint (public URL + publishable key only).
 */
export async function ensureSupabaseInitialized(): Promise<boolean> {
  if (supabase !== null) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const resp = await fetch('/api/config', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!resp.ok) return false;
      const contentType = resp.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) return false;

      const payload = (await resp.json()) as {
        configured?: boolean;
        url?: string;
        publishableKey?: string;
      };
      if (!payload?.configured || !payload.url || !payload.publishableKey) {
        return false;
      }

      const client = createSafeSupabaseClient(
        sanitizeEnvValue(payload.url),
        sanitizeEnvValue(payload.publishableKey)
      );
      if (!client) return false;

      supabase = client;
      isSupabaseConfigured = true;
      return true;
    } catch {
      return false;
    }
  })();

  return initPromise;
}


