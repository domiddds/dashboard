import { withSupabase } from '@supabase/server';

export const config = {
  runtime: 'edge',
};

const handler = withSupabase(
  {
    auth: 'none',
    cors: 'disabled',
  },
  async () => {
    const hasUrl = Boolean(process.env.SUPABASE_URL?.trim());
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

    return Response.json({
      ok: true,
      configured: hasUrl && hasPublishableKey && hasSecretKey && hasJwks,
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
