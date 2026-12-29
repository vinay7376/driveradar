import { NextResponse } from 'next/server';
import { getSessionFromRequest, isAuthConfigured } from '@/lib/auth';

export async function GET(request: Request) {
  const session = getSessionFromRequest(request);
  return NextResponse.json(
    {
      authenticated: session !== null,
      authConfigured: isAuthConfigured(),
      user: session
        ? {
            userId: session.userId,
            email: session.email,
            role: session.role,
          }
        : null,
    },
    { status: 200 }
  );
}
