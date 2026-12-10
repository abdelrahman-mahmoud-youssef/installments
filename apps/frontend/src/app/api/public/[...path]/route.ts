import { NextRequest, NextResponse } from 'next/server';
import { fetchBackend } from '@/lib/backend-fetch';

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxyToPublicBackend(request: NextRequest, path: string[]): Promise<NextResponse> {
  const targetPath = `/public/${path.join('/')}${request.nextUrl.search}`;
  const hasBody = request.method !== 'GET' && request.method !== 'DELETE';

  const backendResponse = await fetchBackend(targetPath, {
    method: request.method,
    headers: hasBody ? { 'Content-Type': 'application/json' } : {},
    body: hasBody ? await request.text() : undefined,
  });

  const responseBody = await backendResponse.text();
  const hasResponseBody = responseBody.length > 0 && backendResponse.status !== 204;
  return new NextResponse(hasResponseBody ? responseBody : null, {
    status: backendResponse.status,
    headers: { 'Content-Type': backendResponse.headers.get('Content-Type') ?? 'application/json' },
  });
}

export async function GET(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  return proxyToPublicBackend(request, (await context.params).path);
}

export async function POST(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  return proxyToPublicBackend(request, (await context.params).path);
}

export async function PATCH(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  return proxyToPublicBackend(request, (await context.params).path);
}

export async function DELETE(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  return proxyToPublicBackend(request, (await context.params).path);
}
