import { NextRequest, NextResponse } from 'next/server';
import { config } from '@/lib/config';
import { respondToSignIn } from '@/lib/sign-in-response';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await request.text();

  const backendResponse = await fetch(`${config.backendUrl}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });

  return respondToSignIn(backendResponse);
}
