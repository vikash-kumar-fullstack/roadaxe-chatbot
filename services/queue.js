// services/queue.js
const Redis = require("ioredis");
const { Queue, Worker } = require("bullmq");
const { logInfo, logError } = require("./logger");
const fs = require("fs");
const path = require("path");

let useRedis = false;
let redisConnection = null;

const inMemoryQueues = new Map();
const LOCK_DB_FILE = path.join(__dirname, "lock_fallback_db.json");

function loadInMemoryLocks() {
  try {
    if (fs.existsSync(LOCK_DB_FILE)) {
      const data = fs.readFileSync(LOCK_DB_FILE, "utf8");
      const parsed = JSON.parse(data || "{}");
      const locks = new Map();
      for (const [key, val] of Object.entries(parsed)) {
        locks.set(key, Number(val));
      }
      return locks;
    }
  } catch (err) {
    logError(`[Lock] Failed to load persisted locks`, err);
  }
  return new Map();
}

function saveInMemoryLocks(locks) {
  try {
    const obj = Object.fromEntries(locks);
    fs.writeFileSync(LOCK_DB_FILE, JSON.stringify(obj, null, 2), "utf8");
  } catch (err) {
    logError(`[Lock] Failed to save locks`, err);
  }
}
const bullQueues = new Map();
const bullWorkers = new Map();

const DB_FILE = path.join(__dirname, "queue_fallback_db.json");

class InMemoryQueue {
  constructor(name) {
    this.name = name;
    this.jobs = [];
    this.processing = false;
    this.paused = false;
    this.processedJobIds = new Set();
    this.processor = null;
    this.loadJobs();
  }

  loadJobs() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const data = fs.readFileSync(DB_FILE, "utf8");
        const allPersisted = JSON.parse(data || "{}");
        const queueJobs = allPersisted[this.name] || [];
        this.jobs = queueJobs;
        for (const job of this.jobs) {
          if (job.opts && job.opts.jobId) {
            this.processedJobIds.add(job.opts.jobId);
          }
        }
        logInfo(`[InMemoryQueue] Loaded ${this.jobs.length} persisted jobs for queue: ${this.name}`);
      }
    } catch (err) {
      logError(`[InMemoryQueue] Failed to load persisted jobs for queue: ${this.name}`, err);
    }
  }

  saveJobs() {
    try {
      let allPersisted = {};
      if (fs.existsSync(DB_FILE)) {
        const data = fs.readFileSync(DB_FILE, "utf8");
        allPersisted = JSON.parse(data || "{}");
      }
      allPersisted[this.name] = this.jobs;
      fs.writeFileSync(DB_FILE, JSON.stringify(allPersisted, null, 2), "utf8");
    } catch (err) {
      logError(`[InMemoryQueue] Failed to save jobs for queue: ${this.name}`, err);
    }
  }

  async add(jobName, data, opts = {}) {
    const jobId = opts.jobId;
    if (jobId) {
      if (this.processedJobIds.has(jobId)) {
        logInfo(`[InMemoryQueue] Duplicate job ignored: ${jobId}`, { jobId, queue: this.name });
        return;
      }
      this.processedJobIds.add(jobId);
    }
    this.jobs.push({ name: jobName, data, opts });
    this.saveJobs();
    logInfo(`[InMemoryQueue] Job added: ${jobName}`, { jobId, queue: this.name });
    this.processNext();
  }

  setProcessor(processor) {
    this.processor = processor;
    this.processNext();
  }

  pause() {
    this.paused = true;
    logInfo(`[InMemoryQueue] Queue ${this.name} PAUSED.`);
  }

  resume() {
    this.paused = false;
    logInfo(`[InMemoryQueue] Queue ${this.name} RESUMED. Processing next job.`);
    this.processNext();
  }

  async processNext() {
    if (this.processing || !this.processor || this.jobs.length === 0 || this.paused) {
      return;
    }
    this.processing = true;
    const job = this.jobs[0]; // Peek first job
    try {
      logInfo(`[InMemoryQueue] Processing job: ${job.name}`, { jobId: job.opts.jobId, queue: this.name });
      const mockJob = {
        name: job.name,
        data: job.data,
        id: job.opts.jobId,
        log: (msg) => logInfo(`[InMemoryQueue Job Log] ${msg}`, { jobId: job.opts.jobId })
      };
      await this.processor(mockJob);
      logInfo(`[InMemoryQueue] Job completed successfully: ${job.name}`, { jobId: job.opts.jobId, queue: this.name });
      
      // Shift and save only on successful execution
      this.jobs.shift();
      this.saveJobs();
    } catch (err) {
      job.attemptsMade = (job.attemptsMade || 0) + 1;
      const maxAttempts = (job.opts && job.opts.attempts) || 3;
      
      if (job.attemptsMade >= maxAttempts) {
        logInfo(`[InMemoryQueue] Job ${job.name} exceeded max attempts (${maxAttempts}). Moving to DLQ.`, { jobId: job.opts.jobId });
        
        try {
          const DeadLetterJob = require("../models/DeadLetterJob");
          await DeadLetterJob.create({
            queueName: this.name,
            jobId: job.opts.jobId || `inmem_${Date.now()}_${Math.floor(100 + Math.random()*900)}`,
            jobName: job.name,
            data: job.data,
            failedReason: err.message
          });
        } catch (dbErr) {
          logError(`[InMemoryQueue] Failed to write DeadLetterJob to DB`, dbErr);
        }
        
        this.jobs.shift();
      } else {
        logInfo(`[InMemoryQueue] Job ${job.name} will be retried (Attempt ${job.attemptsMade}/${maxAttempts})`, { jobId: job.opts.jobId });
        const failedJob = this.jobs.shift();
        this.jobs.push(failedJob);
      }
      this.saveJobs();
    } finally {
      this.processing = false;
      setImmediate(() => this.processNext());
    }
  }
}

function getOrCreateInMemoryQueue(name) {
  if (!inMemoryQueues.has(name)) {
    inMemoryQueues.set(name, new InMemoryQueue(name));
  }
  return inMemoryQueues.get(name);
}

async function checkRedisConnection() {
  return new Promise((resolve) => {
    const client = new Redis({
      host: process.env.REDIS_HOST || "127.0.0.1",
      port: parseInt(process.env.REDIS_PORT || "6379"),
      connectTimeout: 1000,
      lazyConnect: true,
      maxRetriesPerRequest: 0
    });

    client.connect()
      .then(() => {
        logInfo("🔌 Redis connection successful. Using BullMQ.");
        redisConnection = client;
        useRedis = true;
        resolve(true);
      })
      .catch((err) => {
        logInfo("⚠️ Redis not available. Falling back to InMemoryQueue.", { error: err.message });
        client.disconnect();
        useRedis = false;
        resolve(false);
      });
  });
}

async function initQueueSystem() {
  await checkRedisConnection();
  if (process.env.NODE_ENV === "production" && !useRedis) {
    logError("❌ Production startup blocked: Redis is required but not available.");
    process.exit(1);
  }
}

async function addJob(queueName, jobName, data, options = {}) {
  // Ensure default retry settings if not specified
  const finalOptions = {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 5000
    },
    ...options
  };

  const jobId = finalOptions.jobId;
  if (useRedis && redisConnection) {
    try {
      if (!bullQueues.has(queueName)) {
        bullQueues.set(queueName, new Queue(queueName, {
          connection: redisConnection
        }));
      }
      const queue = bullQueues.get(queueName);
      await queue.add(jobName, data, finalOptions);
      logInfo(`[BullMQ] Job added to queue ${queueName}: ${jobName}`, { jobId });
    } catch (err) {
      logError(`[BullMQ] Error adding job to queue ${queueName}, using fallback`, err, { jobId });
      const fallbackQueue = getOrCreateInMemoryQueue(queueName);
      await fallbackQueue.add(jobName, data, finalOptions);
    }
  } else {
    const queue = getOrCreateInMemoryQueue(queueName);
    await queue.add(jobName, data, finalOptions);
  }
}

function registerWorker(queueName, processor, opts = {}) {
  const concurrency = opts.concurrency || 1;
  if (useRedis && redisConnection) {
    const worker = new Worker(queueName, async (job) => {
      try {
        logInfo(`[BullMQ Worker] Processing job: ${job.name}`, { jobId: job.id, queue: queueName });
        await processor(job);
        logInfo(`[BullMQ Worker] Job completed: ${job.name}`, { jobId: job.id, queue: queueName });
      } catch (err) {
        logError(`[BullMQ Worker] Job failed: ${job.name}`, err, { jobId: job.id, queue: queueName });
        throw err;
      }
    }, {
      connection: redisConnection,
      concurrency
    });

    worker.on("failed", async (job, err) => {
      logError(`[BullMQ Worker] Job ${job ? job.id : "unknown"} failed globally`, err, { queue: queueName });
      
      const maxAttempts = job ? (job.opts?.attempts || 3) : 3;
      if (job && job.attemptsMade >= maxAttempts) {
        try {
          const DeadLetterJob = require("../models/DeadLetterJob");
          await DeadLetterJob.create({
            queueName,
            jobId: job.id,
            jobName: job.name,
            data: job.data,
            failedReason: err.message
          });
          logInfo(`[BullMQ Worker] Job ${job.id} saved to DLQ in MongoDB.`);
        } catch (dbErr) {
          logError(`[BullMQ Worker] Failed to save job ${job.id} to MongoDB DLQ`, dbErr);
        }
      }
    });

    bullWorkers.set(queueName, worker);
  } else {
    const queue = getOrCreateInMemoryQueue(queueName);
    queue.setProcessor(processor);
  }
}

async function acquireLock(key, ttlMs = 10000) {
  if (useRedis && redisConnection) {
    try {
      const acquired = await redisConnection.set(key, "locked", "NX", "PX", ttlMs);
      return acquired === "OK";
    } catch (err) {
      logError(`[Lock] Redis acquireLock error for key ${key}, fallback to InMemory`, err);
    }
  }
  const now = Date.now();
  const locks = loadInMemoryLocks();
  const existingLockExpiry = locks.get(key);
  if (existingLockExpiry && existingLockExpiry > now) {
    return false;
  }
  locks.set(key, now + ttlMs);
  saveInMemoryLocks(locks);
  return true;
}

async function releaseLock(key) {
  if (useRedis && redisConnection) {
    try {
      await redisConnection.del(key);
      return;
    } catch (err) {
      logError(`[Lock] Redis releaseLock error for key ${key}, fallback to InMemory`, err);
    }
  }
  const locks = loadInMemoryLocks();
  locks.delete(key);
  saveInMemoryLocks(locks);
}

async function pauseQueue(queueName) {
  if (useRedis && redisConnection) {
    try {
      if (!bullQueues.has(queueName)) {
        bullQueues.set(queueName, new Queue(queueName, {
          connection: redisConnection
        }));
      }
      const queue = bullQueues.get(queueName);
      await queue.pause();
      logInfo(`[BullMQ] Queue ${queueName} paused`);
    } catch (err) {
      logError(`[BullMQ] Failed to pause queue ${queueName}`, err);
    }
  } else {
    const queue = getOrCreateInMemoryQueue(queueName);
    queue.pause();
  }
}

async function resumeQueue(queueName) {
  if (useRedis && redisConnection) {
    try {
      if (!bullQueues.has(queueName)) {
        bullQueues.set(queueName, new Queue(queueName, {
          connection: redisConnection
        }));
      }
      const queue = bullQueues.get(queueName);
      await queue.resume();
      logInfo(`[BullMQ] Queue ${queueName} resumed`);
    } catch (err) {
      logError(`[BullMQ] Failed to resume queue ${queueName}`, err);
    }
  } else {
    const queue = getOrCreateInMemoryQueue(queueName);
    queue.resume();
  }
}

function getRedisClient() {
  return useRedis ? redisConnection : null;
}

module.exports = {
  initQueueSystem,
  addJob,
  registerWorker,
  acquireLock,
  releaseLock,
  getRedisClient,
  pauseQueue,
  resumeQueue
};
