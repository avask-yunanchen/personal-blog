import type { APIRoute } from 'astro';
import { getSiteSettings, listPublishedPosts } from '../lib/db';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = async ({ url, locals }) => {
  const { DB, SITE_TITLE, SITE_SUBTITLE, SITE_AUTHOR, SITE_URL } = locals.runtime.env;
  const siteOrigin = (SITE_URL || url.origin).replace(/\/+$/, '');

  const [siteSettings, postsData] = await Promise.all([
    getSiteSettings(DB, { SITE_TITLE, SITE_SUBTITLE, SITE_AUTHOR }),
    listPublishedPosts(DB, { page: 1, pageSize: 20 }),
  ]);

  const itemsXml = postsData.posts
    .map((post) => {
      const link = `${siteOrigin}/posts/${encodeURIComponent(post.slug)}`;
      const pubDate = new Date(post.published_at || post.created_at).toUTCString();
      const desc = post.summary || post.content.slice(0, 200);
      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <category>${escapeXml(post.category)}</category>
      <description>${escapeXml(desc)}</description>
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(siteSettings.site_title)}</title>
    <link>${escapeXml(siteOrigin)}</link>
    <description>${escapeXml(siteSettings.site_subtitle)}</description>
    <language>zh-CN</language>
    <atom:link href="${escapeXml(siteOrigin)}/rss.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
