import { withSupabase } from '@supabase/server';

export const config = {
  runtime: 'edge',
};

const MAX_ATTEMPTS = 5;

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

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
    }

    const rawCode =
      body && typeof body === 'object' ? (body as { code?: unknown }).code : undefined;

    if (typeof rawCode !== 'string' || !/^\d{6}$/.test(rawCode.trim())) {
      return Response.json(
        { error: 'Masukkan 6 digit kode OTP yang valid.' },
        { status: 400 }
      );
    }

    const candidate = rawCode.trim();

    const { data: otpRow, error: fetchErr } = await ctx.supabaseAdmin
      .from('member_otp_requests')
      .select('id, code, attempts, used, expires_at')
      .eq('user_id', callerId)
      .eq('used', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchErr || !otpRow) {
      return Response.json(
        { error: 'Belum ada permintaan OTP aktif. Silakan minta kode baru.' },
        { status: 404 }
      );
    }

    if (Date.now() > new Date(otpRow.expires_at).getTime()) {
      await ctx.supabaseAdmin
        .from('member_otp_requests')
        .delete()
        .eq('id', otpRow.id);
      return Response.json(
        { error: 'Kode OTP sudah kedaluwarsa (lebih dari 1 menit). Silakan minta kode baru.' },
        { status: 410 }
      );
    }

    if (otpRow.attempts >= MAX_ATTEMPTS) {
      await ctx.supabaseAdmin
        .from('member_otp_requests')
        .delete()
        .eq('id', otpRow.id);
      return Response.json(
        { error: 'Terlalu banyak percobaan gagal. Silakan minta kode OTP baru.' },
        { status: 429 }
      );
    }

    if (otpRow.code !== candidate) {
      const nextAttempts = otpRow.attempts + 1;
      if (nextAttempts >= MAX_ATTEMPTS) {
        await ctx.supabaseAdmin
          .from('member_otp_requests')
          .delete()
          .eq('id', otpRow.id);
        return Response.json(
          { error: 'Kode OTP salah terlalu banyak kali. Silakan minta kode baru.' },
          { status: 429 }
        );
      }
      await ctx.supabaseAdmin
        .from('member_otp_requests')
        .update({ attempts: nextAttempts })
        .eq('id', otpRow.id);
      return Response.json(
        { error: 'Kode OTP 6 digit tidak sesuai.' },
        { status: 400 }
      );
    }

    // Consume OTP immediately so it cannot be reused
    await ctx.supabaseAdmin
      .from('member_otp_requests')
      .update({ used: true })
      .eq('id', otpRow.id);

    return Response.json({
      ok: true,
      verified: true,
    });
  }
);

export async function POST(req: Request): Promise<Response> {
  return handler(req);
}
