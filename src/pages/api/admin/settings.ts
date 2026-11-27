import type { APIRoute } from 'astro';
import { getSiteSettings, updateSiteSettings } from '../../../lib/db';

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export const GET: APIRoute = async ({ locals }) => {
  const { DB, SITE_TITLE, SITE_SUBTITLE, SITE_AUTHOR } = locals.runtime.env;
  const settings = await getSiteSettings(DB, { SITE_TITLE, SITE_SUBTITLE, SITE_AUTHOR });
  return jsonResponse({ settings });
};

export const PUT: APIRoute = async ({ request, locals }) => {
  const { DB, SITE_TITLE, SITE_SUBTITLE, SITE_AUTHOR } = locals.runtime.env;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: '无效的 JSON 请求体' }, 400);
  }

  await updateSiteSettings(DB, {
    site_title: typeof body.site_title === 'string' ? body.site_title.trim() : undefined,
    site_subtitle: typeof body.site_subtitle === 'string' ? body.site_subtitle.trim() : undefined,
    site_author: typeof body.site_author === 'string' ? body.site_author.trim() : undefined,
    site_bio: typeof body.site_bio === 'string' ? body.site_bio.trim() : undefined,
    about_markdown: typeof body.about_markdown === 'string' ? body.about_markdown : undefined,
    github_url: typeof body.github_url === 'string' ? body.github_url.trim() : undefined,
    email: typeof body.email === 'string' ? body.email.trim() : undefined,
  });

  const settings = await getSiteSettings(DB, { SITE_TITLE, SITE_SUBTITLE, SITE_AUTHOR });
  return jsonResponse({ settings });
};
