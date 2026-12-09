import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { config } from '@/lib/config';
import { respondToSignIn } from '@/lib/sign-in-response';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const token = (await cookies()).get(config.authCookieName)?.value;
  if (!token) {
    return NextResponse.json({ statusCode: 401, message: 'Unauthorized', error: 'Unauthorized' }, { status: 401 });
  }

  const backendResponse = await fetch(`${config.backendUrl}/auth/password`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: await request.text(),
  });

  return respondToSignIn(backendResponse);
}
