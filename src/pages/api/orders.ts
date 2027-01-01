import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { sendOrderEmails } from '../../lib/email';
import { verifyTurnstile } from '../../lib/turnstile';
import { SHIPPING_METHODS, isShippingMethod, shippingCost, isShippableState } from '../../lib/shipping';

export const prerender = false;

// Shipping prices live here on the server, so the browser can't change them.

const PAYMENTS = new Set(['zelle']);

interface VariantRow {
  id: number;
  label: string;
  price_cents: number;
  stock_qty: number;
  product_name: string;
}

const json = (body: unknown, status = 200) => Response.json(body, { status });

function clean(value: unknown, max = 200) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function makeOrderNumber() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I to misread
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return 'SLB-' + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export const POST: APIRoute = async ({ request, locals }) => {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  const email = clean(body.email, 254);
  const name = clean(body.name);
  const address1 = clean(body.address1);
  const address2 = clean(body.address2);
  const city = clean(body.city, 100);
  const state = clean(body.state, 2).toUpperCase();
  const zip = clean(body.zip, 10);
  const method = clean(body.shipping, 20);
  const shipping = isShippingMethod(method) ? SHIPPING_METHODS[method] : undefined;
  const payment = clean(body.payment, 20);

    const problems: string[] = [];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push('email');
  if (!name) problems.push('name');
  if (!address1) problems.push('address');
  if (!city) problems.push('city');
  if (!state) problems.push('state');
  if (!/^\d{5}(-\d{4})?$/.test(zip)) problems.push('ZIP code');
  if (problems.length > 0) {
    return json({ error: `Please check your ${problems.join(', ')}.` }, 400);
  }
  if (!shipping || !PAYMENTS.has(payment)) {
    return json({ error: 'Please choose a shipping and payment option.' }, 400);
  }
  if (!isShippableState(state)) {
    return json({ error: 'We currently ship only within the lower 48 states.' }, 400);
  }

  // Combine the cart into one quantity per variant, and refuse anything odd.
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
    return json({ error: 'Your order is empty.' }, 400);
  }
  const qtyById = new Map<number, number>();
  for (const item of body.items) {
    const id = Number(item?.variantId);
    const qty = Number(item?.qty);
    if (!Number.isInteger(id) || !Number.isInteger(qty) || qty < 1 || qty > 99) {
      return json({ error: 'Something in the order is not valid.' }, 400);
    }
    qtyById.set(id, (qtyById.get(id) ?? 0) + qty);
  }

    // Confirm with Cloudflare that a real browser sent this order. This runs after the cheap
  // checks above, so a malformed request never uses up a pass.
  const human = await verifyTurnstile(
    clean(body.turnstile, 2048),
    request.headers.get('CF-Connecting-IP'),
  );
  if (!human) {
    return json(
      { error: 'We couldn’t confirm this order came from your browser. Please reload the page and try again.' },
      403,
    );
  }

  const db = env.DB;
  const ids = [...qtyById.keys()];
  const { results: rows } = await db
    .prepare(
      `SELECT v.id, v.label, v.price_cents, v.stock_qty, p.name AS product_name
       FROM variants v JOIN products p ON p.id = v.product_id
       WHERE v.active = 1 AND p.active = 1
         AND v.id IN (${ids.map(() => '?').join(',')})`,
    )
    .bind(...ids)
    .all<VariantRow>();

  if (rows.length !== ids.length) {
    return json({ error: 'Some items are no longer available. Please review your order.' }, 409);
  }

  const short = rows.filter((r) => r.stock_qty < (qtyById.get(r.id) ?? 0));
  if (short.length > 0) {
    const list = short.map((r) => `${r.product_name}, ${r.label} (${r.stock_qty} left)`).join('; ');
    return json({ error: `Not enough stock: ${list}.` }, 409);
  }

  const subtotal = rows.reduce((sum, r) => sum + r.price_cents * (qtyById.get(r.id) ?? 0), 0);
  const shippingCents = shippingCost(method as keyof typeof SHIPPING_METHODS, subtotal);
  const total = subtotal + shippingCents;

  // Two tries, in case a freshly made order number happens to exist already.
  for (let attempt = 0; attempt < 2; attempt++) {
    const orderNumber = makeOrderNumber();

    // A D1 batch runs as one transaction: if any statement fails, none of them happen.
    const statements = [
      ...rows.map((r) =>
        db.prepare('UPDATE variants SET stock_qty = stock_qty - ? WHERE id = ?')
          .bind(qtyById.get(r.id), r.id),
      ),
      db.prepare(
        `INSERT INTO orders (order_number, email, ship_name, ship_address1, ship_address2,
           ship_city, ship_state, ship_zip, shipping_method, payment_method,
           subtotal_cents, shipping_cents, total_cents)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(orderNumber, email, name, address1, address2, city, state, zip,
             shipping.label, payment, subtotal, shippingCents, total),
      ...rows.map((r) =>
        db.prepare(
          `INSERT INTO order_items (order_id, variant_id, product_name, variant_label,
             unit_price_cents, qty)
           VALUES ((SELECT id FROM orders WHERE order_number = ?), ?, ?, ?, ?, ?)`,
        ).bind(orderNumber, r.id, r.product_name, r.label, r.price_cents, qtyById.get(r.id)),
      ),
    ];

    try {
            await db.batch(statements);

      // Send the emails in the background; the customer doesn't wait for them.
      const emailJob = sendOrderEmails({
        orderNumber,
        email,
        name,
        address1,
        address2,
        city,
        state,
        zip,
        shippingLabel: shipping.label,
        items: rows.map((r) => ({
          name: r.product_name,
          label: r.label,
          qty: qtyById.get(r.id) ?? 0,
          unitCents: r.price_cents,
        })),
        subtotalCents: subtotal,
        shippingCents: shippingCents,
        totalCents: total,
        adminUrl: `${new URL(request.url).origin}/admin/orders/${orderNumber}`,
      }).catch((err) => console.error('Order emails failed:', err));
      locals.cfContext?.waitUntil(emailJob);

      return json({ orderNumber, totalCents: total });
    } catch (err) {
      const message = String(err);
      if (message.includes('CHECK constraint')) {
        return json({ error: 'Something in your order just sold out. Please review it and try again.' }, 409);
      }
      if (message.includes('UNIQUE constraint') && attempt === 0) continue;
      console.error(err);
      return json({ error: 'The order could not be saved. Please try again.' }, 500);
    }
  }
  return json({ error: 'The order could not be saved. Please try again.' }, 500);
};