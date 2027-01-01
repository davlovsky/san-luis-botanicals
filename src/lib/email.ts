import { env } from 'cloudflare:workers';
import { money } from './db';

const FROM = 'San Luis Botanicals <orders@akalikapress.com>';
const OWNER_EMAIL = 'davlovsky@gmail.com';
const ZELLE_RECIPIENT = '[ZELLE EMAIL OR PHONE]';

export interface OrderEmail {
  orderNumber: string;
  email: string;
  name: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  zip: string;
  shippingLabel: string;
  items: { name: string; label: string; qty: number; unitCents: number }[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  adminUrl: string;
}

// Customer-typed text goes into HTML, so it has to be escaped.
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

async function send(message: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}) {
  const key = (env as unknown as { RESEND_API_KEY?: string }).RESEND_API_KEY;
  if (!key) {
    console.warn(`RESEND_API_KEY is not set; skipped email: ${message.subject}`);
    return;
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: FROM,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      reply_to: message.replyTo,
    }),
  });
  if (!response.ok) {
    throw new Error(`Resend ${response.status}: ${await response.text()}`);
  }
}

function addressLines(o: OrderEmail) {
  return [
    o.name,
    o.address1,
    o.address2,
    `${o.city}, ${o.state} ${o.zip}`,
  ].filter(Boolean);
}

function itemsHtml(o: OrderEmail) {
  const rows = o.items
    .map(
      (i) => `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #C9BD9F">${esc(i.name)}, ${esc(i.label)}</td>
        <td style="padding:8px 0;border-bottom:1px solid #C9BD9F;text-align:center">${i.qty}</td>
        <td style="padding:8px 0;border-bottom:1px solid #C9BD9F;text-align:right">${money(i.unitCents * i.qty)}</td>
      </tr>`,
    )
    .join('');
  return `<table style="width:100%;border-collapse:collapse;font-size:15px">
    <tr>
      <th style="text-align:left;padding:6px 0;border-bottom:2px solid #2F4237">Item</th>
      <th style="text-align:center;padding:6px 0;border-bottom:2px solid #2F4237">Qty</th>
      <th style="text-align:right;padding:6px 0;border-bottom:2px solid #2F4237">Total</th>
    </tr>
    ${rows}
    <tr><td colspan="2" style="padding:8px 0 2px">Subtotal</td><td style="padding:8px 0 2px;text-align:right">${money(o.subtotalCents)}</td></tr>
    <tr><td colspan="2" style="padding:2px 0">Shipping (${esc(o.shippingLabel)})</td><td style="padding:2px 0;text-align:right">${money(o.shippingCents)}</td></tr>
    <tr><td colspan="2" style="padding:6px 0;font-weight:600;border-top:2px solid #2F4237">Total</td><td style="padding:6px 0;text-align:right;font-weight:600;border-top:2px solid #2F4237">${money(o.totalCents)}</td></tr>
  </table>`;
}

function itemsText(o: OrderEmail) {
  return [
    ...o.items.map((i) => `${i.name}, ${i.label} × ${i.qty}: ${money(i.unitCents * i.qty)}`),
    `Subtotal: ${money(o.subtotalCents)}`,
    `Shipping (${o.shippingLabel}): ${money(o.shippingCents)}`,
    `Total: ${money(o.totalCents)}`,
  ].join('\n');
}

function wrap(inner: string) {
  return `<div style="background:#F2ECDD;padding:24px 12px">
    <div style="max-width:560px;margin:0 auto;background:#FBF8F1;padding:28px;border-top:6px solid #2F4237;font-family:Helvetica,Arial,sans-serif;color:#24291F;line-height:1.55">
      <div style="font-family:Georgia,serif;font-size:22px;font-weight:bold;color:#2F4237;margin-bottom:16px">San Luis Botanicals</div>
      ${inner}
    </div>
  </div>`;
}

export async function sendOrderEmails(o: OrderEmail) {
  const address = addressLines(o);

  const customerHtml = wrap(`
    <h1 style="font-family:Georgia,serif;font-size:24px;color:#2F4237;margin:0 0 12px">Thank you for your order</h1>
    <p style="margin:0 0 16px">Order number <strong>${esc(o.orderNumber)}</strong>.</p>
    <p style="margin:0 0 20px;padding:12px 14px;background:#F3E8CC;border-left:4px solid #C9A353">
      To pay by Zelle, send <strong>${money(o.totalCents)}</strong> to <strong>${esc(ZELLE_RECIPIENT)}</strong>
      and put <strong>${esc(o.orderNumber)}</strong> in the memo. Your order ships once the payment arrives.
    </p>
    ${itemsHtml(o)}
    <h2 style="font-family:Georgia,serif;font-size:18px;color:#2F4237;margin:24px 0 6px">Shipping to</h2>
    <p style="margin:0">${address.map(esc).join('<br>')}</p>
    <p style="margin:24px 0 0;font-size:14px;color:#55604C">Questions? Just reply to this email.</p>
  `);

  const customerText = [
    'Thank you for your order.',
    `Order number ${o.orderNumber}.`,
    '',
    `To pay by Zelle, send ${money(o.totalCents)} to ${ZELLE_RECIPIENT} and put ${o.orderNumber} in the memo. Your order ships once the payment arrives.`,
    '',
    itemsText(o),
    '',
    'Shipping to:',
    ...address,
    '',
    'Questions? Just reply to this email.',
  ].join('\n');

  const ownerHtml = wrap(`
    <h1 style="font-family:Georgia,serif;font-size:24px;color:#2F4237;margin:0 0 12px">New order ${esc(o.orderNumber)}</h1>
    <p style="margin:0 0 16px">${money(o.totalCents)} from ${esc(o.name)} (${esc(o.email)}), awaiting Zelle payment.</p>
    <p style="margin:0 0 20px"><a href="${esc(o.adminUrl)}" style="color:#8F3F23">Open the order in the admin</a></p>
    ${itemsHtml(o)}
    <h2 style="font-family:Georgia,serif;font-size:18px;color:#2F4237;margin:24px 0 6px">Ship to</h2>
    <p style="margin:0">${address.map(esc).join('<br>')}</p>
  `);

  const ownerText = [
    `New order ${o.orderNumber}: ${money(o.totalCents)} from ${o.name} (${o.email}), awaiting Zelle payment.`,
    `Admin: ${o.adminUrl}`,
    '',
    itemsText(o),
    '',
    'Ship to:',
    ...address,
  ].join('\n');

  const results = await Promise.allSettled([
    send({
      to: o.email,
      subject: `Your San Luis Botanicals order ${o.orderNumber}`,
      html: customerHtml,
      text: customerText,
      replyTo: OWNER_EMAIL,
    }),
    send({
      to: OWNER_EMAIL,
      subject: `New order ${o.orderNumber} · ${money(o.totalCents)}`,
      html: ownerHtml,
      text: ownerText,
      replyTo: o.email,
    }),
  ]);
  results.forEach((r) => {
    if (r.status === 'rejected') console.error('Order email failed:', r.reason);
  });
}

export async function sendShippedEmail(o: {
  orderNumber: string;
  email: string;
  name: string;
  trackingNumber: string;
}) {
  const trackUrl = `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encodeURIComponent(o.trackingNumber)}`;

  const html = wrap(`
    <h1 style="font-family:Georgia,serif;font-size:24px;color:#2F4237;margin:0 0 12px">Your order is on its way</h1>
    <p style="margin:0 0 16px">Order <strong>${esc(o.orderNumber)}</strong> has shipped with USPS.</p>
    <p style="margin:0 0 20px;padding:12px 14px;background:#F3E8CC;border-left:4px solid #C9A353">
      Tracking number <strong>${esc(o.trackingNumber)}</strong><br>
      <a href="${esc(trackUrl)}" style="color:#8F3F23">Track your package</a>
    </p>
    <p style="margin:0">It’s packed in plain, unmarked packaging. Tracking can take a few hours to show the first scan.</p>
    <p style="margin:24px 0 0;font-size:14px;color:#55604C">Questions? Just reply to this email.</p>
  `);

  const text = [
    'Your order is on its way.',
    `Order ${o.orderNumber} has shipped with USPS.`,
    '',
    `Tracking number: ${o.trackingNumber}`,
    `Track it here: ${trackUrl}`,
    '',
    'It’s packed in plain, unmarked packaging. Tracking can take a few hours to show the first scan.',
    '',
    'Questions? Just reply to this email.',
  ].join('\n');

  await send({
    to: o.email,
    subject: `Your San Luis Botanicals order ${o.orderNumber} has shipped`,
    html,
    text,
    replyTo: OWNER_EMAIL,
  });
}

export async function sendContactEmail(m: {
  name: string;
  email: string;
  orderNumber: string;
  message: string;
}) {
  const html = wrap(`
    <h1 style="font-family:Georgia,serif;font-size:22px;color:#2F4237;margin:0 0 12px">Message from the contact form</h1>
    <p style="margin:0 0 6px"><strong>From:</strong> ${esc(m.name)} (${esc(m.email)})</p>
    ${m.orderNumber ? `<p style="margin:0 0 6px"><strong>Order:</strong> ${esc(m.orderNumber)}</p>` : ''}
    <p style="margin:16px 0;padding:12px 14px;background:#F3E8CC;border-left:4px solid #C9A353;white-space:pre-wrap">${esc(m.message)}</p>
    <p style="margin:0;font-size:14px;color:#55604C">Reply to this email to answer ${esc(m.name)} directly.</p>
  `);

  const text = [
    'Message from the contact form',
    `From: ${m.name} (${m.email})`,
    m.orderNumber ? `Order: ${m.orderNumber}` : '',
    '',
    m.message,
  ].join('\n');

  await send({
    to: OWNER_EMAIL,
    subject: `Contact form: ${m.name}${m.orderNumber ? ` (${m.orderNumber})` : ''}`,
    html,
    text,
    replyTo: m.email,
  });
}