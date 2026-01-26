import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Middleware is disabled - payment verification handled directly in API routes
// This avoids Edge Function size limits from x402-next dependencies
export function middleware(request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: [],
};
