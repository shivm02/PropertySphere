import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../config/env';

let connection: IORedis | null = null;
let lifecycleQueue: Queue | null = null;

export function getRedisConnection(): IORedis {
  if (!connection) {
    connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null, enableReadyCheck: false, lazyConnect: true });
    connection.on('error', () => {});
  }
  return connection;
}

export function getLifecycleQueue(): Queue {
  if (!lifecycleQueue) {
    lifecycleQueue = new Queue('propertysphere-lifecycle', {
      connection: getRedisConnection(),
      defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: 100, removeOnFail: 200 }
    });
  }
  return lifecycleQueue;
}

export async function enqueueJobSafe(jobName: string, payload: Record<string, unknown>, dedupeKey?: string): Promise<{ queued: boolean; jobId?: string }> {
  if (env.NODE_ENV === 'test') return { queued: true, jobId: dedupeKey || 'test-job' };
  try {
    const job = await getLifecycleQueue().add(jobName, payload, { jobId: dedupeKey ? dedupeKey.replace(/[^a-zA-Z0-9_-]/g, '_') : undefined });
    return { queued: true, jobId: job.id };
  } catch { return { queued: false }; }
}
