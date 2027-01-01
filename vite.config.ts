import { sites } from '@openai/sites-vite-plugin';
import vinext from 'vinext';
import { defineConfig } from 'vite';
import hostingConfig from './.openai/hosting.json' with { type: 'json' };
import { scaleType } from './lib/type-scale';

const SITE_CREATOR_DATABASE_ID = 'cd1b13e7-b85b-4023-88a6-8522153c5a82';

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === 'seatbelt';

const d1Databases = d1
  ? [
      {
        binding: d1,
        database_name: 'site-creator-d1',
        database_id: SITE_CREATOR_DATABASE_ID,
      },
    ]
  : [];
const r2Buckets = r2
  ? [
      {
        binding: r2,
        bucket_name: 'site-creator-r2',
      },
    ]
  : [];

const localBindingConfig = {
  // vinext's app router plus the daily digest's Cron handler.
  main: './worker/index.ts',
  triggers: { crons: ['30 21 * * *', '15 22 * * *'] },
  compatibility_flags: ['nodejs_compat'],
  d1_databases: d1Databases,
  r2_buckets: [...r2Buckets, { binding: 'DB_SNAPSHOTS', bucket_name: 'optionflow-private-snapshots' }],
  // No production data, media, backup binding or paid server keys in branch previews.
  previews: {
    vars: { OPTIONFLOW_PREVIEW: '1' },
    d1_databases: d1 ? [{
      binding: d1,
      database_name: 'optionflow-preview-d1',
      database_id: '094543e2-2f55-4742-9420-09c011bb2b10',
    }] : [],
    r2_buckets: r2 ? [{ binding: r2, bucket_name: 'optionflow-preview-r2' }] : [],
  },
};

export default defineConfig(async () => {
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= 'false';
  process.env.WRANGLER_LOG_PATH ??= '.wrangler/logs';
  process.env.MINIFLARE_REGISTRY_PATH ??= '.wrangler/registry';

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import('@cloudflare/vite-plugin');

  return {
    server: isCodexSeatbeltSandbox
      ? { watch: { useFsEvents: false, usePolling: true } }
      : undefined,
    plugins: [
      { name: 'type-scale', enforce: 'pre', transform: (code: string, id: string) => (/\.css(\?|$)/.test(id) && !id.includes('node_modules') ? { code: scaleType(code), map: null } : undefined) },
      vinext(),
      sites(),
      cloudflare({
        viteEnvironment: { name: 'rsc', childEnvironments: ['ssr'] },
        config: localBindingConfig,
      }),
    ],
  };
});
