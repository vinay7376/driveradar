import { NextResponse } from 'next/server';
import { buildSessionCookieHeader } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }

  const { origin } = new URL(request.url);
  return NextResponse.redirect(`${origin}/login`, {
    status: 303,
    headers: {
      'Set-Cookie': buildSessionCookieHeader('', 0),
    },
  });
}
