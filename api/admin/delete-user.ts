import { withSupabase } from '@supabase/server';

export const config = {
  runtime: 'edge',
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const handler = withSupabase(
  {
    auth: 'user',
    cors: 'disabled',
  },
  async (req, ctx) => {
    if (req.method !== 'POST' && req.method !== 'DELETE') {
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

    const userId =
      body && typeof body === 'object' ? (body as { userId?: unknown }).userId : undefined;

    if (typeof userId !== 'string' || !UUID_REGEX.test(userId.trim())) {
      return Response.json({ error: 'ID akun tidak valid.' }, { status: 400 });
    }

    const targetId = userId.trim();
    if (targetId === callerId) {
      return Response.json(
        { error: 'Akun yang sedang login tidak dapat dihapus.' },
        { status: 400 }
      );
    }

    const { data: targetProfile, error: targetErr } = await ctx.supabaseAdmin
      .from('user_profiles')
      .select('id, role')
      .eq('id', targetId)
      .maybeSingle();

    if (targetErr || !targetProfile) {
      return Response.json({ error: 'Akun anggota tidak ditemukan.' }, { status: 404 });
    }

    if (targetProfile.role === 'admin') {
      return Response.json(
        { error: 'Akun Admin tidak dapat dihapus.' },
        { status: 403 }
      );
    }

    // Delete from Supabase Auth (cascades user_profiles and account_dashboard_data)
    const { error: deleteErr } =
      await ctx.supabaseAdmin.auth.admin.deleteUser(targetId);

    if (deleteErr) {
      return Response.json(
        { error: deleteErr.message || 'Gagal menghapus akun dari Supabase Auth.' },
        { status: 500 }
      );
    }

    return Response.json({ ok: true });
  }
);

export async function POST(req: Request): Promise<Response> {
  return handler(req);
}

export async function DELETE(req: Request): Promise<Response> {
  return handler(req);
}
