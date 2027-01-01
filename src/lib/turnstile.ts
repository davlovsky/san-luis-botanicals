import { env } from 'cloudflare:workers';

// Ask Cloudflare whether the pass the browser sent is genuine. Each pass works only once.
export async function verifyTurnstile(token: string, ip: string | null): Promise<boolean> {
  if (!token) {
    console.error('Turnstile: no pass was sent with the order.');
    return false;
  }
  if (!env.TURNSTILE_SECRET_KEY) {
    console.error('Turnstile: TURNSTILE_SECRET_KEY is not set.');
    return false;
  }

  const form = new FormData();
  form.append('secret', env.TURNSTILE_SECRET_KEY);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);

  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
    });
    const result = (await response.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (result.success !== true) {
      console.error('Turnstile refused:', result['error-codes']);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Turnstile check failed:', err);
    return false;
  }
}