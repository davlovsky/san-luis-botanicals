// Public key, safe in the page. Locally, Cloudflare's invisible test key, which always passes.
export const TURNSTILE_SITE_KEY = import.meta.env.DEV
  ? '1x00000000000000000000BB'
  : '0x4AAAAAAHMC9dnXwLk3g7Z1';