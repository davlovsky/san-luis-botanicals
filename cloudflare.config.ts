import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'san-luis-botanicals',
    compatibilityDate: '2026-12-01',
    compatibilityFlags: ['nodejs_compat'],
    env: {
      DB: bindings.d1({ id: '726a51c5-d8ff-44ba-afdb-c868540a3e30' }),
      RESEND_API_KEY: bindings.secret(),
	  TURNSTILE_SECRET_KEY: bindings.secret(),
    },
  },
});