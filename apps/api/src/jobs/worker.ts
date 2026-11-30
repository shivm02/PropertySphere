import { Worker } from 'bullmq';
import { pool } from '../db/pool';
import { getRedisConnection } from './queue';
import { sendNotificationEmail } from '../modules/integrations/service';

async function scanOverdueRentSchedules(): Promise<number> {
  const res = await pool.query(`UPDATE rent_schedules SET status = 'OVERDUE', updated_at = NOW() WHERE status IN ('PENDING','PARTIAL') AND due_date < CURRENT_DATE AND amount_paid < amount_due RETURNING id`);
  return res.rowCount || 0;
}

const worker = new Worker('propertysphere-lifecycle', async (job) => {
  if (job.name === 'send_notification') {
    const { to, subject, body } = job.data as { to: string; subject: string; body: string };
    await sendNotificationEmail(to, subject, body);
    return { sent: true };
  }
  if (job.name === 'scan_overdue_rent') return { markedOverdue: await scanOverdueRentSchedules() };
  if (job.name === 'simulate_failing_job') throw new Error('Simulated transient downstream lease notification outage');
  return { ignored: true };
}, { connection: getRedisConnection(), concurrency: 4 });

worker.on('failed', async (job, err) => {
  if (!job) return;
  try {
    await pool.query(`INSERT INTO failed_jobs(queue_name, job_name, payload, error_message, attempts, status) VALUES ($1,$2,$3,$4,$5,'FAILED')`,
      ['propertysphere-lifecycle', job.name, JSON.stringify(job.data), err.message, job.attemptsMade]);
  } catch (dbErr) { console.error(JSON.stringify({ level: 'error', event: 'dlq_write_failed', err: String(dbErr) })); }
});

const interval = setInterval(() => { scanOverdueRentSchedules().catch(() => {}); }, 5 * 60 * 1000);
console.log(JSON.stringify({ level: 'info', event: 'worker_started', queue: 'propertysphere-lifecycle' }));
const shutdown = async () => { clearInterval(interval); await worker.close(); await pool.end(); process.exit(0); };
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
