import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { IDEMPOTENCY_KEY_HEADER, IDEMPOTENT_REPLAYED_HEADER } from '@/lib/api/client';
import { fetchBackend } from '@/lib/backend-fetch';

export async function proxyToBackend(
  request: NextRequest,
  pathSegments: string[],
  tokenCookieName: string,
): Promise<NextResponse> {
  const cookieStore = await cookies();
  const token = cookieStore.get(tokenCookieName)?.value;

  if (!token) {
    return NextResponse.json(
      { statusCode: 401, message: 'Unauthorized', error: 'Unauthorized' },
      { status: 401 },
    );
  }

  const targetPath = `/${pathSegments.join('/')}${request.nextUrl.search}`;
  const hasBody = request.method !== 'GET' && request.method !== 'DELETE';
  const idempotencyKey = request.headers.get(IDEMPOTENCY_KEY_HEADER);

  const backendResponse = await fetchBackend(targetPath, {
    method: request.method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(idempotencyKey ? { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey } : {}),
    },
    body: hasBody ? await request.text() : undefined,
  });

  const responseBody = await backendResponse.text();
  const hasResponseBody = responseBody.length > 0 && backendResponse.status !== 204;
  const replayed = backendResponse.headers.get(IDEMPOTENT_REPLAYED_HEADER);
  return new NextResponse(hasResponseBody ? responseBody : null, {
    status: backendResponse.status,
    headers: {
      'Content-Type': backendResponse.headers.get('Content-Type') ?? 'application/json',
      ...(replayed ? { [IDEMPOTENT_REPLAYED_HEADER]: replayed } : {}),
    },
  });
}
