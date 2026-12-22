import { generateVerificationCode } from './authStore';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export interface MemberOtpEntry {
  id: string;
  userId: string;
  memberName: string;
  code: string;
  expiresAt: number; // epoch ms
  createdAt: number; // epoch ms
}

interface LocalOtpRecord extends MemberOtpEntry {
  attempts: number;
  used: boolean;
}

const OTP_STORAGE_KEY = 'wf_dashboard_otp_requests_v1';
export const OTP_TTL_MS = 60_000; // 1 minute
const MAX_LOCAL_ATTEMPTS = 5;

function readLocalOtps(): LocalOtpRecord[] {
  try {
    const raw = window.localStorage.getItem(OTP_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (item): item is LocalOtpRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as LocalOtpRecord).id === 'string' &&
        typeof (item as LocalOtpRecord).userId === 'string' &&
        typeof (item as LocalOtpRecord).code === 'string' &&
        !(item as LocalOtpRecord).used &&
        (item as LocalOtpRecord).expiresAt > now
    );
  } catch {
    return [];
  }
}

function writeLocalOtps(items: LocalOtpRecord[]): void {
  try {
    window.localStorage.setItem(OTP_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Generates a 6-digit OTP valid for 1 minute and makes it visible ONLY to Admin.
 * Never returns the OTP code to the requesting Anggota.
 */
export async function requestMemberOtp(params: {
  userId: string;
  memberName: string;
}): Promise<
  | { ok: true; requestId: string; expiresAt: number }
  | { ok: false; error: string }
> {
  if (isSupabaseConfigured && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const accessToken = session?.access_token;
    if (!accessToken) {
      return { ok: false, error: 'Sesi login tidak ditemukan. Silakan masuk ulang.' };
    }

    try {
      const resp = await fetch('/api/otp/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const payload = (await resp.json().catch(() => null)) as {
        ok?: boolean;
        requestId?: string;
        expiresAt?: string;
        error?: string;
      } | null;

      if (!resp.ok || !payload?.ok || !payload.expiresAt) {
        return {
          ok: false,
          error:
            payload?.error ||
            'Gagal meminta OTP dari server. Pastikan tabel member_otp_requests sudah dibuat di Supabase.',
        };
      }

      return {
        ok: true,
        requestId: payload.requestId ?? `otp-${Date.now()}`,
        expiresAt: new Date(payload.expiresAt).getTime(),
      };
    } catch {
      return {
        ok: false,
        error: 'Tidak dapat menghubungi server OTP (/api/otp/request).',
      };
    }
  }

  // Local fallback (for AI Studio preview without Supabase env vars)
  const now = Date.now();
  const expiresAt = now + OTP_TTL_MS;
  const code = generateVerificationCode();
  const requestId = `otp-${now}`;
  const cleaned = readLocalOtps().filter((item) => item.userId !== params.userId);
  cleaned.unshift({
    id: requestId,
    userId: params.userId,
    memberName: params.memberName.trim() || 'Anggota',
    code,
    createdAt: now,
    expiresAt,
    attempts: 0,
    used: false,
  });
  writeLocalOtps(cleaned);

  return { ok: true, requestId, expiresAt };
}

/**
 * Verifies a member's 6-digit OTP against the active 1-minute request.
 */
export async function verifyMemberOtp(params: {
  userId: string;
  code: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const cleaned = params.code.trim();
  if (!/^\d{6}$/.test(cleaned)) {
    return { ok: false, error: 'Masukkan 6 digit kode OTP yang valid.' };
  }

  if (isSupabaseConfigured && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const accessToken = session?.access_token;
    if (!accessToken) {
      return { ok: false, error: 'Sesi login tidak ditemukan. Silakan masuk ulang.' };
    }

    try {
      const resp = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ code: cleaned }),
      });
      const payload = (await resp.json().catch(() => null)) as {
        ok?: boolean;
        verified?: boolean;
        error?: string;
      } | null;

      if (!resp.ok || !payload?.ok) {
        return {
          ok: false,
          error: payload?.error || 'Kode OTP 6 digit tidak sesuai atau sudah kedaluwarsa.',
        };
      }

      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Tidak dapat menghubungi server verifikasi OTP.',
      };
    }
  }

  // Local fallback verification
  const list = readLocalOtps();
  const idx = list.findIndex((item) => item.userId === params.userId);
  if (idx === -1) {
    return {
      ok: false,
      error: 'Kode OTP sudah kedaluwarsa (lebih dari 1 menit) atau belum diminta.',
    };
  }

  const target = list[idx];
  if (Date.now() > target.expiresAt) {
    writeLocalOtps(list.filter((item) => item.id !== target.id));
    return {
      ok: false,
      error: 'Kode OTP sudah kedaluwarsa (lebih dari 1 menit). Silakan minta kode baru.',
    };
  }

  if (target.attempts >= MAX_LOCAL_ATTEMPTS) {
    writeLocalOtps(list.filter((item) => item.id !== target.id));
    return {
      ok: false,
      error: 'Terlalu banyak percobaan gagal. Silakan minta kode OTP baru.',
    };
  }

  if (target.code !== cleaned) {
    const nextAttempts = target.attempts + 1;
    if (nextAttempts >= MAX_LOCAL_ATTEMPTS) {
      writeLocalOtps(list.filter((item) => item.id !== target.id));
      return {
        ok: false,
        error: 'Kode OTP salah terlalu banyak kali. Silakan minta kode baru.',
      };
    }
    list[idx] = { ...target, attempts: nextAttempts };
    writeLocalOtps(list);
    return { ok: false, error: 'Kode OTP 6 digit tidak sesuai.' };
  }

  // Single-use: remove immediately upon successful verification
  writeLocalOtps(list.filter((item) => item.id !== target.id));
  return { ok: true };
}

/**
 * Fetches active (unexpired, unused) OTP requests strictly for Admin viewing.
 * In Supabase mode, RLS ensures only is_admin() can select rows.
 */
export async function fetchActiveOtpRequestsForAdmin(): Promise<MemberOtpEntry[]> {
  if (isSupabaseConfigured && supabase) {
    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from('member_otp_requests')
      .select('id, user_id, member_name, code, expires_at, created_at')
      .eq('used', false)
      .gt('expires_at', nowIso)
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      memberName: String(row.member_name ?? 'Anggota'),
      code: String(row.code ?? ''),
      expiresAt: new Date(String(row.expires_at)).getTime(),
      createdAt: new Date(String(row.created_at)).getTime(),
    }));
  }

  return readLocalOtps()
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(({ id, userId, memberName, code, expiresAt, createdAt }) => ({
      id,
      userId,
      memberName,
      code,
      expiresAt,
      createdAt,
    }));
}

export async function deleteOtpRequestForAdmin(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await supabase.from('member_otp_requests').delete().eq('id', id);
    return;
  }
  const next = readLocalOtps().filter((item) => item.id !== id);
  writeLocalOtps(next);
}
