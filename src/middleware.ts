import { defineMiddleware } from 'astro:middleware';
import { SESSION_COOKIE_NAME, verifySessionToken } from './lib/auth';

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  const isAdminPage = pathname.startsWith('/admin') && pathname !== '/admin/login';
  const isAdminApi = pathname.startsWith('/api/admin') && pathname !== '/api/admin/login';

  if (!isAdminPage && !isAdminApi) {
    return next();
  }

  const secret = context.locals.runtime?.env?.SESSION_SECRET ?? '';
  const token = context.cookies.get(SESSION_COOKIE_NAME)?.value;
  const isAuthenticated = await verifySessionToken(token, secret);

  if (!isAuthenticated) {
    if (isAdminApi) {
      return new Response(JSON.stringify({ error: '未登录或会话已过期' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    const redirectTarget = encodeURIComponent(pathname + context.url.search);
    return context.redirect(`/admin/login?next=${redirectTarget}`);
  }

  return next();
});
