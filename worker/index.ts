/**
 * The Worker's entry: vinext's app router for requests, plus the Cron trigger (`triggers.crons` in
 * vite.config.ts) that writes 每日彙總 after the US close. The page writes a missed one when it opens.
 */
import app from 'vinext/server/app-router-entry';
import { runDailyDigest } from '@/lib/server/daily-digest';
import { renderWithNonce } from '@/lib/server/page-policy';
import { runAutomaticBackup } from '@/lib/server/automatic-backup';

const worker = {
  ...app,
  async fetch(...args: Parameters<typeof app.fetch>) {
    const [request, ...context] = args;
    if (process.env.NODE_ENV === 'development' || new URL(request.url).pathname.startsWith('/api/')) {
      return app.fetch(...args);
    }
    return renderWithNonce(request, input => app.fetch(input, ...context));
  },
  async scheduled(controller: ScheduledController, env: Cloudflare.Env, ctx: ExecutionContext) {
    if (env.OPTIONFLOW_PREVIEW === '1') return;
    if (controller.cron === '15 22 * * *') {
      ctx.waitUntil(runAutomaticBackup(controller.scheduledTime).then(
        () => console.log('Daily database backup completed'),
        () => { throw new Error('Daily database backup failed'); },
      ));
      return;
    }
    ctx.waitUntil(runDailyDigest(controller.scheduledTime).then(
      (run) => console.log(`Daily digest: ${run.state}${run.record ? ` (${run.record.day}, ${run.record.status})` : ''}`),
      () => { throw new Error('Daily digest failed'); },
    ));
  },
};

export default worker;
