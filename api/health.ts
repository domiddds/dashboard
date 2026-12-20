import { withSupabase } from '@supabase/server';

export const config = {
  runtime: 'edge',
};

const handler = withSupabase(
  {
    auth: 'none',
    cors: 'disabled',
  },
  async (_req, ctx) => {
    const rawUrl = (process.env.SUPABASE_URL ?? '').trim();
    const hasUrl = Boolean(rawUrl);
    let projectHost: string | null = null;
    if (hasUrl) {
      try {
        projectHost = new URL(rawUrl).hostname;
      } catch {
        projectHost = null;
      }
    }

    const hasPublishableKey = Boolean(
      process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
        process.env.SUPABASE_PUBLISHABLE_KEYS?.trim()
    );
    const hasSecretKey = Boolean(
      process.env.SUPABASE_SECRET_KEY?.trim() ||
        process.env.SUPABASE_SECRET_KEYS?.trim()
    );
    const hasJwks = Boolean(
      process.env.SUPABASE_JWKS_URL?.trim() ||
        process.env.SUPABASE_JWKS?.trim() ||
        hasUrl
    );

    let userProfilesTableReady = false;
    let schemaHint: string | null = null;
    if (hasUrl && hasSecretKey && ctx.supabaseAdmin) {
      const { error } = await ctx.supabaseAdmin
        .from('user_profiles')
        .select('id', { head: true, count: 'exact' });
      if (!error) {
        userProfilesTableReady = true;
      } else {
        schemaHint = error.message;
      }
    }

    return Response.json({
      ok: true,
      configured: hasUrl && hasPublishableKey && hasSecretKey && hasJwks,
      projectHost,
      userProfilesTableReady,
      schemaHint,
      checks: {
        url: hasUrl,
        publishableKey: hasPublishableKey,
        secretKey: hasSecretKey,
        jwks: hasJwks,
      },
    });
  }
);

export async function GET(req: Request): Promise<Response> {
  return handler(req);
}
