import { withSupabase } from '@supabase/server';

export const config = {
  runtime: 'edge',
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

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

    // Verify caller has admin role in user_profiles using RLS-scoped client
    const { data: callerProfile, error: callerErr } = await ctx.supabase
      .from('user_profiles')
      .select('role')
      .eq('id', callerId)
      .maybeSingle();

    if (callerErr || callerProfile?.role !== 'admin') {
      return Response.json(
        { error: 'Aksi ini hanya tersedia untuk Admin.' },
        { status: 403 }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
    }

    if (!body || typeof body !== 'object') {
      return Response.json({ error: 'Payload tidak valid.' }, { status: 400 });
    }

    const { userId, fullName, jobTitle, email, password } = body as {
      userId?: unknown;
      fullName?: unknown;
      jobTitle?: unknown;
      email?: unknown;
      password?: unknown;
    };

    if (typeof userId !== 'string' || !UUID_REGEX.test(userId.trim())) {
      return Response.json({ error: 'ID akun tidak valid.' }, { status: 400 });
    }

    const targetId = userId.trim();

    const { data: targetProfile, error: targetErr } = await ctx.supabaseAdmin
      .from('user_profiles')
      .select('id, role, email')
      .eq('id', targetId)
      .maybeSingle();

    if (targetErr || !targetProfile) {
      return Response.json({ error: 'Akun anggota tidak ditemukan.' }, { status: 404 });
    }

    // Protect other admin accounts from cross-account credential overwrites
    if (targetProfile.role === 'admin' && targetId !== callerId) {
      return Response.json(
        { error: 'Akun Admin lain tidak dapat diubah dari endpoint ini.' },
        { status: 403 }
      );
    }

    const authUpdates: { email?: string; password?: string } = {};
    if (typeof email === 'string' && email.trim()) {
      const cleanedEmail = email.trim().toLowerCase();
      if (!isValidEmail(cleanedEmail)) {
        return Response.json(
          { error: 'Masukkan alamat email yang valid.' },
          { status: 400 }
        );
      }
      if (cleanedEmail !== targetProfile.email) {
        authUpdates.email = cleanedEmail;
      }
    }

    if (typeof password === 'string' && password.length > 0) {
      if (password.length < 6) {
        return Response.json(
          { error: 'Kata sandi baru minimal 6 karakter.' },
          { status: 400 }
        );
      }
      authUpdates.password = password;
    }

    if (Object.keys(authUpdates).length > 0) {
      const { error: authUpdateErr } =
        await ctx.supabaseAdmin.auth.admin.updateUserById(targetId, {
          ...authUpdates,
          ...(authUpdates.email ? { email_confirm: true } : {}),
        });
      if (authUpdateErr) {
        return Response.json(
          { error: authUpdateErr.message || 'Gagal memperbarui kredensial akun.' },
          { status: 400 }
        );
      }
    }

    const profileUpdates: Record<string, string> = {
      updated_at: new Date().toISOString(),
    };
    if (typeof fullName === 'string') {
      profileUpdates.full_name = fullName.trim().slice(0, 120);
    }
    if (typeof jobTitle === 'string') {
      profileUpdates.job_title = jobTitle.trim().slice(0, 120);
    }
    if (authUpdates.email) {
      profileUpdates.email = authUpdates.email;
    }

    if (Object.keys(profileUpdates).length > 1) {
      const { error: profileUpdateErr } = await ctx.supabaseAdmin
        .from('user_profiles')
        .update(profileUpdates)
        .eq('id', targetId);

      if (profileUpdateErr) {
        return Response.json(
          { error: profileUpdateErr.message || 'Gagal memperbarui profil akun.' },
          { status: 500 }
        );
      }
    }

    return Response.json({
      ok: true,
      message: 'Data akun berhasil diperbarui di Supabase Auth & database.',
    });
  }
);

export async function POST(req: Request): Promise<Response> {
  return handler(req);
}
