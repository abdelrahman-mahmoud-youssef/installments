import { NextResponse } from 'next/server';
import { setAuthCookie } from '@/lib/set-auth-cookie';

interface TwoFactorChallenge {
  requiresTwoFactor: true;
  challengeToken: string;
}

interface SessionToken {
  accessToken: string;
}

function isTwoFactorChallenge(data: unknown): data is TwoFactorChallenge {
  return typeof data === 'object' && data !== null && 'requiresTwoFactor' in data;
}

export async function respondToSignIn(backendResponse: Response): Promise<NextResponse> {
  const data: unknown = await backendResponse.json();

  if (!backendResponse.ok) {
    return NextResponse.json(data, { status: backendResponse.status });
  }

  if (isTwoFactorChallenge(data)) {
    return NextResponse.json(data);
  }

  await setAuthCookie((data as SessionToken).accessToken);
  return NextResponse.json({ success: true });
}
