import type { APIRoute } from 'astro';
import { sendContactEmail } from '../../lib/email';
import { verifyTurnstile } from '../../lib/turnstile';

export const prerender = false;

const json = (body: unknown, status = 200) => Response.json(body, { status });

// One line of text: collapse line breaks and runs of spaces, trim, cap the length.
const line = (value: unknown, max: number) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

export const POST: APIRoute = async ({ request }) => {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  const name = line(body.name, 100);
  const email = line(body.email, 254);
  const orderNumber = line(body.orderNumber, 20).toUpperCase();
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 5000) : '';

  const problems: string[] = [];
  if (!name) problems.push('name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push('email');
  if (!message) problems.push('message');
  if (problems.length > 0) {
    return json({ error: `Please check your ${problems.join(', ')}.` }, 400);
  }

  const human = await verifyTurnstile(line(body.turnstile, 2048), request.headers.get('CF-Connecting-IP'));
  if (!human) {
    return json(
      { error: 'We couldn’t confirm this message came from your browser. Please reload the page and try again.' },
      403,
    );
  }

  try {
    await sendContactEmail({ name, email, orderNumber, message });
  } catch (err) {
    console.error('Contact email failed:', err);
    return json({ error: 'The message could not be sent. Please try again in a few minutes.' }, 502);
  }
  return json({ ok: true });
};