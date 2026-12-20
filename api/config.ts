export const config = {
  runtime: 'edge',
};

function sanitizeEnvValue(raw: string | undefined): string {
  if (!raw) return '';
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

export async function GET(): Promise<Response> {
  const url = sanitizeEnvValue(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  );
  const publishableKey = sanitizeEnvValue(
    process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY
  );

  // Defense in depth: never return a secret key to the browser
  const isSecretKey = /^sb_secret_/i.test(publishableKey);

  if (!url || !publishableKey || !isValidHttpUrl(url) || isSecretKey) {
    return Response.json(
      { configured: false },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  return Response.json(
    {
      configured: true,
      url,
      publishableKey,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
