import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/db';

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      service: 'driveradar',
      timestamp: new Date().toISOString(),
      persistenceMode: isDatabaseConfigured() ? 'postgres' : 'localStorage-mvp',
      dbConfigured: isDatabaseConfigured(),
      aiProviderConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    },
    { status: 200 }
  );
}
