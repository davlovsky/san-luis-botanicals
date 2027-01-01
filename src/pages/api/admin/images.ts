import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { MAX_PHOTOS } from '../../../lib/admin';

export const prerender = false;

const json = (body: unknown, status = 200) => Response.json(body, { status });
const TYPES = new Set(['image/webp', 'image/jpeg']);
const MAX_BASE64 = 1_400_000; // large photo, about 1 MB
const MAX_THUMB = 300_000; // small copy, about 220 KB
const BASE64 = /^[A-Za-z0-9+/=]+$/;

export const POST: APIRoute = async ({ request }) => {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }
  const db = env.DB;

  if (body.action === 'upload') {
    const productId = Number(body.productId);
    const width = Number(body.width);
    const height = Number(body.height);
    const data = typeof body.data === 'string' ? body.data : '';
    const thumb = typeof body.thumb === 'string' ? body.thumb : '';
    const contentType = String(body.contentType ?? '');
    const alt = String(body.alt ?? '').trim().slice(0, 200);

    if (!Number.isInteger(productId) || productId <= 0) return json({ error: 'Unknown product.' }, 400);
    if (!TYPES.has(contentType)) return json({ error: 'Unsupported image type.' }, 400);
    if (!data || data.length > MAX_BASE64 || !BASE64.test(data)) {
      return json({ error: 'The photo is too large or damaged.' }, 400);
    }
    if (!thumb || thumb.length > MAX_THUMB || !BASE64.test(thumb)) {
      return json({ error: 'The small copy is missing or damaged.' }, 400);
    }
    if (!(width > 0 && height > 0)) return json({ error: 'Missing image size.' }, 400);

    const count = await db
      .prepare('SELECT COUNT(*) AS n FROM product_images WHERE product_id = ?')
      .bind(productId)
      .first<{ n: number }>();
    if ((count?.n ?? 0) >= MAX_PHOTOS) {
      return json({ error: `A product can have at most ${MAX_PHOTOS} photos.` }, 400);
    }

    try {
      await db
        .prepare(`INSERT INTO product_images (product_id, data, thumb, content_type, width, height, alt, sort_order)
                  VALUES (?, ?, ?, ?, ?, ?, ?,
                    (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM product_images WHERE product_id = ?))`)
        .bind(productId, data, thumb, contentType, width, height, alt, productId)
        .run();
    } catch (err) {
      console.error(err);
      return json({ error: 'The photo could not be saved.' }, 500);
    }
    return json({ ok: true });
  }

  if (body.action === 'main') {
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) return json({ error: 'Unknown photo.' }, 400);
    // Put this photo ahead of every other photo of the same product.
    await db
      .prepare(`UPDATE product_images
                SET sort_order = (
                  SELECT MIN(sort_order) FROM product_images
                  WHERE product_id = (SELECT product_id FROM product_images WHERE id = ?)
                ) - 1
                WHERE id = ?`)
      .bind(id, id)
      .run();
    return json({ ok: true });
  }

  if (body.action === 'delete') {
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) return json({ error: 'Unknown photo.' }, 400);
    await db.prepare('DELETE FROM product_images WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }

  return json({ error: 'Unknown action.' }, 400);
};