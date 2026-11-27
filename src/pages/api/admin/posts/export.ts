import type { APIRoute } from 'astro';
import { getPostById, listAllPostsAdmin } from '../../../../lib/db';
import { serializePostToMarkdown } from '../../../../lib/frontmatter';

export const GET: APIRoute = async ({ url, locals }) => {
  const { DB } = locals.runtime.env;
  const idParam = url.searchParams.get('id');

  if (idParam) {
    const id = Number(idParam);
    if (!Number.isInteger(id) || id <= 0) {
      return new Response('Invalid post id', { status: 400 });
    }
    const post = await getPostById(DB, id);
    if (!post) {
      return new Response('Post not found', { status: 404 });
    }
    const md = serializePostToMarkdown(post);
    const filename = `${post.slug || `post-${post.id}`}.md`;
    return new Response(md, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      },
    });
  }

  const posts = await listAllPostsAdmin(DB);
  const backup = {
    exported_at: new Date().toISOString(),
    count: posts.length,
    posts: posts.map((p) => ({
      ...p,
      markdown_document: serializePostToMarkdown(p),
    })),
  };

  return new Response(JSON.stringify(backup, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="blog-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
};
