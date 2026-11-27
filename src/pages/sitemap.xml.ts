import type { APIRoute } from 'astro';
import {
  listPublishedPosts,
  listCategoriesWithCounts,
  listTagsWithCounts,
} from '../lib/db';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = async ({ url, locals }) => {
  const { DB, SITE_URL } = locals.runtime.env;
  const origin = (SITE_URL || url.origin).replace(/\/+$/, '');

  const [postsData, categories, tags] = await Promise.all([
    listPublishedPosts(DB, { page: 1, pageSize: 500 }),
    listCategoriesWithCounts(DB),
    listTagsWithCounts(DB),
  ]);

  const urls: Array<{ loc: string; lastmod?: string }> = [
    { loc: `${origin}/` },
    { loc: `${origin}/archives` },
    { loc: `${origin}/about` },
    { loc: `${origin}/search` },
  ];

  for (const post of postsData.posts) {
    urls.push({
      loc: `${origin}/posts/${encodeURIComponent(post.slug)}`,
      lastmod: (post.updated_at || post.published_at || post.created_at).slice(0, 10),
    });
  }
  for (const cat of categories) {
    urls.push({ loc: `${origin}/categories/${encodeURIComponent(cat.name)}` });
  }
  for (const tag of tags) {
    urls.push({ loc: `${origin}/tags/${encodeURIComponent(tag.name)}` });
  }

  const body = urls
    .map(
      (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
  </url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
