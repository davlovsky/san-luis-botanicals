import { defineMiddleware } from 'astro:middleware';

// The email(s) you log into Cloudflare Access with.
const ADMIN_EMAILS = ['davlovsky@gmail.com'];

export const onRequest = defineMiddleware(async (context, next) => {
  const path = context.url.pathname;
  const isAdmin = path === '/admin' || path.startsWith('/admin/') || path.startsWith('/api/admin/');

  if (isAdmin && !import.meta.env.DEV) {
    const email = context.request.headers
      .get('cf-access-authenticated-user-email')
      ?.toLowerCase();
    if (!email || !ADMIN_EMAILS.includes(email)) {
      return new Response('Forbidden', { status: 403 });
    }
  }

  return next();
});