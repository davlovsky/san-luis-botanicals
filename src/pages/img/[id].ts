import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

export const prerender = false;

// GET /img/12 -> the large photo; GET /img/12?size=thumb -> the small copy
export const GET: APIRoute = async ({ params, url }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return new Response('Not found', { status: 404 });
  }

  const row = await env.DB
    .prepare('SELECT data, thumb, content_type FROM product_images WHERE id = ?')
    .bind(id)
    .first<{ data: string; thumb: string; content_type: string }>();
  if (!row) {
    return new Response('Not found', { status: 404 });
  }

  const wantThumb = url.searchParams.get('size') === 'thumb';
  const encoded = wantThumb && row.thumb ? row.thumb : row.data;
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));

  return new Response(bytes, {
    headers: {
      'Content-Type': row.content_type,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};