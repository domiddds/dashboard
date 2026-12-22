import { withSupabase } from '@supabase/server';

export const config = {
  runtime: 'edge',
};

function generateSixDigitOtp(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(arr[0] % 1_000_000).padStart(6, '0');
}

const OTP_TTL_MS = 60_000; // 1 minute

const handler = withSupabase(
  {
    auth: 'user',
    cors: 'disabled',
  },
  async (req, ctx) => {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const callerId = ctx.userClaims?.id;
    if (!callerId) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile, error: profErr } = await ctx.supabase
      .from('user_profiles')
      .select('full_name, email')
      .eq('id', callerId)
      .maybeSingle();

    if (profErr || !profile) {
      return Response.json(
        { error: 'Profil anggota tidak ditemukan.' },
        { status: 404 }
      );
    }

    const memberName =
      profile.full_name?.trim() ||
      profile.email?.split('@')[0] ||
      'Anggota';

    // Invalidate any previous unused OTP requests for this member
    await ctx.supabaseAdmin
      .from('member_otp_requests')
      .delete()
      .eq('user_id', callerId);

    const code = generateSixDigitOtp();
    const expiresAtIso = new Date(Date.now() + OTP_TTL_MS).toISOString();

    const { data: inserted, error: insertErr } = await ctx.supabaseAdmin
      .from('member_otp_requests')
      .insert({
        user_id: callerId,
        member_name: memberName,
        code,
        attempts: 0,
        used: false,
        expires_at: expiresAtIso,
      })
      .select('id, expires_at')
      .single();

    if (insertErr || !inserted) {
      return Response.json(
        { error: insertErr?.message || 'Gagal membuat permintaan OTP.' },
        { status: 500 }
      );
    }

    // Never return the OTP code to the requesting member — only Admin sees it in Verifikasi Anggota
    return Response.json({
      ok: true,
      requestId: inserted.id,
      expiresAt: inserted.expires_at,
    });
  }
);

export async function POST(req: Request): Promise<Response> {
  return handler(req);
}
