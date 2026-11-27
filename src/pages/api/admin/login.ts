import type { APIRoute } from 'astro';
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getSessionCookieOptions,
  verifyAdminPassword,
} from '../../../lib/auth';

export const POST: APIRoute = async ({ request, cookies, url, locals }) => {
  const { ADMIN_PASSWORD, SESSION_SECRET } = locals.runtime.env;
  if (!ADMIN_PASSWORD || !SESSION_SECRET) {
    return new Response(JSON.stringify({ error: '服务端未配置 ADMIN_PASSWORD 或 SESSION_SECRET' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  let password = '';
  try {
    const body = (await request.json()) as { password?: unknown };
    password = typeof body.password === 'string' ? body.password : '';
  } catch {
    return new Response(JSON.stringify({ error: '请求格式错误' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const ok = await verifyAdminPassword(password, ADMIN_PASSWORD);
  if (!ok) {
    return new Response(JSON.stringify({ error: '管理员密码错误' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const token = await createSessionToken(SESSION_SECRET);
  cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(url));

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
