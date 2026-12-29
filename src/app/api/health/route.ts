import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/db';
import { isAuthConfigured } from '@/lib/auth';
import { isSupabaseStorageConfigured } from '@/lib/storage-provider';
import { isSupabaseAuthConfigured } from '@/lib/supabase/env';

export async function GET() {
  const dbConfigured = isDatabaseConfigured();
  return NextResponse.json(
    {
      ok: true,
      service: 'driveradar',
      timestamp: new Date().toISOString(),
      persistenceMode: dbConfigured ? 'postgres' : 'localStorage-mvp',
      dbConfigured,
      authConfigured: isAuthConfigured(),
      supabaseAuthConfigured: isSupabaseAuthConfigured(),
      storageConfigured: isSupabaseStorageConfigured(),
      aiProviderConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    },
    { status: 200 }
  );
}
