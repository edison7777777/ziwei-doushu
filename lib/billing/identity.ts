/**
 * 匿名用户身份：httpOnly cookie 里的随机 uid（开源版没有登录系统）
 *
 * 接入登录后，把这里换成「登录用户 id」即可，钱包与解锁记录都按 uid 存。
 * 注意：清 cookie / 换浏览器会看不到已购内容 —— 上线前应接登录或手机号绑定。
 */
import 'server-only';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';

export const UID_COOKIE = 'zw_uid';
const UID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function getOrCreateUid(): Promise<string> {
  const jar = await cookies();
  const existing = jar.get(UID_COOKIE)?.value;
  if (existing && UID_RE.test(existing)) return existing;
  const uid = randomUUID();
  jar.set(UID_COOKIE, uid, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365 * 2,
  });
  return uid;
}
