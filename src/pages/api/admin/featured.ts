import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { MAX_FEATURED } from '../../../lib/admin';

export const prerender = false;

const json = (body: unknown, status = 200) => Response.json(body, { status });

export const POST: APIRoute = async ({ request }) => {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  const productId = Number(body.productId);
  if (!Number.isInteger(productId) || productId <= 0) return json({ error: 'Unknown product.' }, 400);
  const db = env.DB;

  if (body.featured === true) {
    const { results } = await db
      .prepare('SELECT name FROM products WHERE featured_at IS NOT NULL AND id != ? ORDER BY featured_at')
      .bind(productId)
      .all<{ name: string }>();
    if (results.length >= MAX_FEATURED) {
      const names = results.map((r) => r.name).join(', ');
      return json({ error: `${MAX_FEATURED} products are already featured (${names}). Take one off first.` }, 400);
    }
    await db
      .prepare(`UPDATE products SET featured_at = COALESCE(featured_at, datetime('now')) WHERE id = ?`)
      .bind(productId)
      .run();
  } else {
    await db.prepare('UPDATE products SET featured_at = NULL WHERE id = ?').bind(productId).run();
  }

  return json({ ok: true });
};