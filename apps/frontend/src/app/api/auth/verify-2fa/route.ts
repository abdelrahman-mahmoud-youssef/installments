import { NextRequest, NextResponse } from 'next/server';
import { fetchBackend } from '@/lib/backend-fetch';
import { respondToSignIn } from '@/lib/sign-in-response';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await request.text();

  const backendResponse = await fetchBackend('/auth/2fa/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });

  return respondToSignIn(backendResponse);
}
