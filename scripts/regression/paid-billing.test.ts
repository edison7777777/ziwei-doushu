/**
 * 灵签计费：定价、扣费、重复解锁不重复扣、余额不足、并发扣费、存储持久化
 */
import './_server-only-stub';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

async function main() {
  const { CREDIT_COST, INITIAL_GIFT, applyConsume, applyAdd, createInitialWallet, normalizeWallet } = await import('../../lib/billing/credits');
  const { MemoryBillingStore, FileBillingStore } = await import('../../lib/billing/store');
  const ledger = await import('../../lib/billing/ledger');

  // ── 定价集中在 CREDIT_COST ──
  assert.equal(CREDIT_COST.liunian_2027_report.cost, 99);
  assert.equal(CREDIT_COST.mingshu_pdf.cost, 199);

  // ── 纯函数：扣费 / 幂等 / 余额不足 ──
  let w = applyAdd(createInitialWallet(0), 200, '测试', 'grant', 0);
  assert.equal(w.balance, INITIAL_GIFT + 200);
  const first = applyConsume(w, 'liunian_2027_report', 'liunian2027:abc', 1);
  assert.equal(first.result.ok, true);
  assert.equal(first.result.required, 99);
  assert.equal(first.wallet.balance, INITIAL_GIFT + 200 - 99);
  assert.deepEqual(first.wallet.unlockedKeys, ['liunian2027:abc']);
  assert.equal(w.balance, INITIAL_GIFT + 200, 'applyConsume 不得修改入参');
  w = first.wallet;
  const again = applyConsume(w, 'liunian_2027_report', 'liunian2027:abc', 2);
  assert.equal(again.result.alreadyUnlocked, true);
  assert.equal(again.result.required, 0);
  assert.equal(again.wallet, w, '已解锁时钱包原样返回');
  const poor = applyConsume(createInitialWallet(0), 'mingshu_pdf', 'mingshu:x', 3);
  assert.equal(poor.result.ok, false);
  assert.equal(poor.result.required, 199);
  assert.equal(poor.wallet.balance, INITIAL_GIFT);
  assert.deepEqual(poor.wallet.unlockedKeys, []);
  assert.throws(() => applyAdd(w, -5, 'x'));
  assert.throws(() => applyAdd(w, 1.5, 'x'));
  assert.equal(normalizeWallet({ balance: 'x' }), null);

  // 解锁键不随流水截断：解锁 60 个之后最早的仍然有效
  let big = applyAdd(createInitialWallet(0), 99 * 60, 'big', 'grant', 0);
  for (let i = 0; i < 60; i++) big = applyConsume(big, 'liunian_2027_report', `k${i}`, i).wallet;
  assert.equal(big.unlockedKeys.length, 60);
  assert.equal(applyConsume(big, 'liunian_2027_report', 'k0').result.alreadyUnlocked, true);
  assert.ok(big.records.length <= 40);

  // ── 服务端钱包（内存存储）──
  const mem = new MemoryBillingStore();
  const uid = 'u-1';
  assert.equal((await ledger.loadWallet(uid, mem)).balance, INITIAL_GIFT, '新用户获得见面礼');
  const r402 = await ledger.consumeCredits(uid, 'liunian_2027_report', 'liunian2027:c1', mem);
  assert.equal(r402.ok, false, '50 灵签不够解锁 99 的报告');
  assert.equal((await ledger.loadWallet(uid, mem)).balance, INITIAL_GIFT);
  await ledger.addCredits(uid, 300, '测试充值', 'grant', mem);
  assert.equal((await ledger.loadWallet(uid, mem)).balance, 350);

  // 同一 unlockKey 并发 10 次，只扣一次
  const results = await Promise.all(Array.from({ length: 10 }, () => ledger.consumeCredits(uid, 'liunian_2027_report', 'liunian2027:c1', mem)));
  assert.equal(results.filter(r => r.ok && !r.alreadyUnlocked).length, 1);
  assert.equal(results.filter(r => r.alreadyUnlocked).length, 9);
  assert.equal((await ledger.loadWallet(uid, mem)).balance, 350 - 99);
  assert.equal(await ledger.isUnlocked(uid, 'liunian2027:c1', mem), true);
  assert.equal(await ledger.isUnlocked('someone-else', 'liunian2027:c1', mem), false, '解锁按用户隔离');

  // 余额只够一次：两个不同 key 并发，只能成功一个，余额不会变负
  const uid2 = 'u-2';
  await ledger.addCredits(uid2, 149, '刚好 199', 'grant', mem);
  const pair = await Promise.all([
    ledger.consumeCredits(uid2, 'mingshu_pdf', 'mingshu:a', mem),
    ledger.consumeCredits(uid2, 'mingshu_pdf', 'mingshu:b', mem),
  ]);
  assert.equal(pair.filter(r => r.ok).length, 1);
  assert.equal((await ledger.loadWallet(uid2, mem)).balance, 0);

  // ── 文件存储：重启（新实例）后余额与解锁仍在 ──
  const dir = mkdtempSync(path.join(tmpdir(), 'zw-billing-'));
  try {
    const f1 = new FileBillingStore(dir);
    await ledger.addCredits('u-f', 100, '充值', 'grant', f1);
    await ledger.consumeCredits('u-f', 'liunian_2027_report', 'liunian2027:f', f1);
    const f2 = new FileBillingStore(dir);
    assert.equal((await ledger.loadWallet('u-f', f2)).balance, INITIAL_GIFT + 100 - 99);
    assert.equal(await ledger.isUnlocked('u-f', 'liunian2027:f', f2), true);
    assert.equal(await f2.incr('ratelimit:x', 60), 1);
    assert.equal(await f2.incr('ratelimit:x', 60), 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // ── 模拟充值开关 ──
  const env = process.env as Record<string, string | undefined>;
  const saved = { NODE_ENV: env.NODE_ENV, BILLING_MOCK: env.BILLING_MOCK };
  env.NODE_ENV = 'production'; delete env.BILLING_MOCK;
  assert.equal(ledger.isMockBillingEnabled(), false, '生产默认关闭模拟充值');
  env.BILLING_MOCK = '1';
  assert.equal(ledger.isMockBillingEnabled(), true);
  env.NODE_ENV = saved.NODE_ENV; env.BILLING_MOCK = saved.BILLING_MOCK;
  if (saved.BILLING_MOCK === undefined) delete env.BILLING_MOCK;

  console.log('paid-billing: ok');
}

main().catch(e => { console.error(e); process.exit(1); });
