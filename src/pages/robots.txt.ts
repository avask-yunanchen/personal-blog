import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ url, locals }) => {
  const origin = (locals.runtime.env.SITE_URL || url.origin).replace(/\/+$/, '');
  const text = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/admin

Sitemap: ${origin}/sitemap.xml
`;
  return new Response(text, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
