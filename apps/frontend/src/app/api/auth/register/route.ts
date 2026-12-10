import { NextRequest, NextResponse } from 'next/server';
import { fetchBackend } from '@/lib/backend-fetch';
import { config } from '@/lib/config';
import { respondToSignIn } from '@/lib/sign-in-response';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const payload = (await request.json()) as Record<string, unknown>;
  const referralCode = request.cookies.get(config.referralCookieName)?.value;

  const backendResponse = await fetchBackend('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(referralCode ? { ...payload, referralCode } : payload),
  });

  const response = await respondToSignIn(backendResponse);
  if (response.ok) {
    response.cookies.delete(config.referralCookieName);
  }
  return response;
}
