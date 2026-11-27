import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ params, locals }) => {
  const rawKey = params.key || '';
  const key = decodeURIComponent(rawKey).replace(/^\/+/, '');

  if (!key || key.includes('..')) {
    return new Response('Invalid media key', { status: 400 });
  }

  const { MEDIA } = locals.runtime.env;
  const object = await MEDIA.get(key);
  if (!object) {
    return new Response('Not Found', { status: 404 });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/octet-stream');
  }
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');

  return new Response(object.body as ReadableStream, {
    status: 200,
    headers,
  });
};
