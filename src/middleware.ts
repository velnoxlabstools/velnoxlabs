import type { NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { routing } from '@/i18n/routing';
import { buildSecurityHeaders } from '@/security/headers';

const intlMiddleware = createMiddleware(routing);

export function middleware(request: NextRequest) {
  const response = intlMiddleware(request);

  const headers = buildSecurityHeaders({
    isProduction: process.env.NODE_ENV === 'production',
  });
  for (const [key, value] of Object.entries(headers)) {
    response.headers.set(key, value);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|_vercel|workers|sounds|images|fonts|favicon\\.ico|robots\\.txt|sitemap.*\\.xml|manifest\\.webmanifest|.*\\..*).*)',
  ],
};
