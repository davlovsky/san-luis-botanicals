import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

export const prerender = false;

// GET /api/stock?ids=4,12,31 -> current stock and price for those weights
export const GET: APIRoute = async ({ url }) => {
  const ids = (url.searchParams.get('ids') ?? '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 50);

  const stock: Record<number, number> = {};
  const prices: Record<number, number> = {};
  ids.forEach((id) => (stock[id] = 0)); // unknown or hidden weights count as sold out

  if (ids.length > 0) {
    const { results } = await env.DB
      .prepare(
        `SELECT v.id, v.stock_qty, v.price_cents
         FROM variants v JOIN products p ON p.id = v.product_id
         WHERE v.active = 1 AND p.active = 1
           AND v.id IN (${ids.map(() => '?').join(',')})`,
      )
      .bind(...ids)
      .all<{ id: number; stock_qty: number; price_cents: number }>();

    for (const row of results) {
      stock[row.id] = row.stock_qty;
      prices[row.id] = row.price_cents;
    }
  }

  return Response.json({ stock, prices }, { headers: { 'Cache-Control': 'no-store' } });
};