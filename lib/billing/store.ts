/**
 * 计费与付费内容的服务端存储（钱包、已生成的报告）
 *
 * - 配了 REDIS_URL：用 Redis（多实例、Serverless 都安全；读改写走 WATCH/MULTI）
 * - 没配：落本地文件 BILLING_DATA_DIR（默认 .data/billing），只适合单进程开发 / 自托管单机
 * - 测试：MemoryBillingStore
 */
import 'server-only';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export interface BillingStore {
  readJson<T>(key: string): Promise<T | null>;
  writeJson(key: string, value: unknown, ttlSec?: number): Promise<void>;
  /**
   * 单键原子读-改-写。fn 返回 value=undefined 表示不写入。
   * 同一键的并发 update 串行执行，保证扣费不会被并发请求绕过。
   */
  update<T, R>(key: string, fn: (current: T | null) => { value?: T; result: R }): Promise<R>;
  /** 计数器 +1，首次创建时设置过期秒数，返回新值 */
  incr(key: string, ttlSec: number): Promise<number>;
}

/** 进程内按键串行（Memory / File 共用） */
class KeyedMutex {
  private tails = new Map<string, Promise<unknown>>();
  async run<R>(key: string, task: () => Promise<R>): Promise<R> {
    const prev = this.tails.get(key) ?? Promise.resolve();
    const next = prev.then(task, task);
    const tail = next.catch(() => undefined);
    this.tails.set(key, tail);
    try {
      return await next;
    } finally {
      if (this.tails.get(key) === tail) this.tails.delete(key);
    }
  }
}

interface Entry { value: unknown; expiresAt?: number }

export class MemoryBillingStore implements BillingStore {
  private data = new Map<string, Entry>();
  private mutex = new KeyedMutex();

  private live(key: string): Entry | undefined {
    const e = this.data.get(key);
    if (e?.expiresAt && e.expiresAt < Date.now()) {
      this.data.delete(key);
      return undefined;
    }
    return e;
  }
  async readJson<T>(key: string): Promise<T | null> {
    const e = this.live(key);
    return e ? (structuredClone(e.value) as T) : null;
  }
  async writeJson(key: string, value: unknown, ttlSec?: number): Promise<void> {
    this.data.set(key, { value: structuredClone(value), expiresAt: ttlSec ? Date.now() + ttlSec * 1000 : undefined });
  }
  update<T, R>(key: string, fn: (current: T | null) => { value?: T; result: R }): Promise<R> {
    return this.mutex.run(key, async () => {
      const { value, result } = fn(await this.readJson<T>(key));
      if (value !== undefined) await this.writeJson(key, value);
      return result;
    });
  }
  incr(key: string, ttlSec: number): Promise<number> {
    return this.mutex.run(key, async () => {
      const e = this.live(key);
      const n = (typeof e?.value === 'number' ? e.value : 0) + 1;
      this.data.set(key, { value: n, expiresAt: e?.expiresAt ?? Date.now() + ttlSec * 1000 });
      return n;
    });
  }
}

export class FileBillingStore implements BillingStore {
  private mutex = new KeyedMutex();
  constructor(private dir: string) {}

  private file(key: string): string {
    const prefix = key.split(':')[0].replace(/[^a-z0-9_-]/gi, '') || 'misc';
    const h = createHash('sha256').update(key).digest('hex').slice(0, 40);
    return path.join(this.dir, prefix, `${h}.json`);
  }
  private async readEntry(key: string): Promise<Entry | null> {
    try {
      const e = JSON.parse(await fs.readFile(this.file(key), 'utf8')) as Entry;
      if (e.expiresAt && e.expiresAt < Date.now()) return null;
      return e;
    } catch {
      return null;
    }
  }
  private async writeEntry(key: string, e: Entry): Promise<void> {
    const f = this.file(key);
    await fs.mkdir(path.dirname(f), { recursive: true });
    const tmp = `${f}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(e));
    await fs.rename(tmp, f);
  }
  async readJson<T>(key: string): Promise<T | null> {
    const e = await this.readEntry(key);
    return e ? (e.value as T) : null;
  }
  async writeJson(key: string, value: unknown, ttlSec?: number): Promise<void> {
    await this.mutex.run(key, () => this.writeEntry(key, { value, expiresAt: ttlSec ? Date.now() + ttlSec * 1000 : undefined }));
  }
  update<T, R>(key: string, fn: (current: T | null) => { value?: T; result: R }): Promise<R> {
    return this.mutex.run(key, async () => {
      const { value, result } = fn(await this.readJson<T>(key));
      if (value !== undefined) await this.writeEntry(key, { value });
      return result;
    });
  }
  incr(key: string, ttlSec: number): Promise<number> {
    return this.mutex.run(key, async () => {
      const e = await this.readEntry(key);
      const n = (typeof e?.value === 'number' ? e.value : 0) + 1;
      await this.writeEntry(key, { value: n, expiresAt: e?.expiresAt ?? Date.now() + ttlSec * 1000 });
      return n;
    });
  }
}

export class RedisBillingStore implements BillingStore {
  // 用最小结构类型描述 ioredis，避免在类型层面绑死版本
  constructor(private redis: import('ioredis').Redis, private prefix = 'zw:') {}

  async readJson<T>(key: string): Promise<T | null> {
    const raw = await this.redis.get(this.prefix + key);
    return raw ? (JSON.parse(raw) as T) : null;
  }
  async writeJson(key: string, value: unknown, ttlSec?: number): Promise<void> {
    const k = this.prefix + key;
    if (ttlSec) await this.redis.set(k, JSON.stringify(value), 'EX', ttlSec);
    else await this.redis.set(k, JSON.stringify(value));
  }
  /**
   * 共享连接上 WATCH 会被别的请求串扰，所以用「键级短锁」（SET NX PX + 比对令牌释放）
   * 包住读改写；多实例部署同样成立。
   */
  async update<T, R>(key: string, fn: (current: T | null) => { value?: T; result: R }): Promise<R> {
    const k = this.prefix + key;
    const lockKey = `${k}:lock`;
    const token = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let locked = false;
    for (let attempt = 0; attempt < 50 && !locked; attempt++) {
      locked = (await this.redis.set(lockKey, token, 'PX', 5000, 'NX')) === 'OK';
      if (!locked) await new Promise(r => setTimeout(r, 40 + Math.random() * 60));
    }
    if (!locked) throw new Error('billing store: lock timeout');
    try {
      const raw = await this.redis.get(k);
      const { value, result } = fn(raw ? (JSON.parse(raw) as T) : null);
      if (value !== undefined) await this.redis.set(k, JSON.stringify(value));
      return result;
    } finally {
      await this.redis.eval(
        "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
        1, lockKey, token,
      );
    }
  }
  async incr(key: string, ttlSec: number): Promise<number> {
    const k = this.prefix + key;
    const n = await this.redis.incr(k);
    if (n === 1) await this.redis.expire(k, ttlSec);
    return n;
  }
}

let singleton: BillingStore | null = null;

export async function getBillingStore(): Promise<BillingStore> {
  if (singleton) return singleton;
  const url = process.env.REDIS_URL?.trim();
  if (url) {
    const { default: Redis } = await import('ioredis');
    singleton = new RedisBillingStore(new Redis(url, { maxRetriesPerRequest: 2 }));
  } else {
    const dir = process.env.BILLING_DATA_DIR?.trim() || path.join(process.cwd(), '.data', 'billing');
    singleton = new FileBillingStore(dir);
  }
  return singleton;
}

/** 测试注入用 */
export function setBillingStoreForTest(store: BillingStore | null): void {
  singleton = store;
}
