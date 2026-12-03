/**
 * 2027 流年报告 / 个人命书：排盘口径、付费墙、扣费流程、PDF
 *
 * AI 走 mock（AI_MOCK=1），存储走内存，不需要任何 key。
 */
import './_server-only-stub';
import assert from 'node:assert/strict';

async function main() {
  process.env.AI_MOCK = '1';
  const { astro } = await import('iztro');
  const { Lunar } = await import('lunar-javascript');
  const { generateChart } = await import('../../lib/ziwei/algorithm');
  const L = await import('../../lib/paid/liunian-2027');
  const { buildLiunianView } = await import('../../lib/paid/paywall');
  const { validateLiunianAi, validateMingshuAi } = await import('../../lib/paid/types');
  const { decodeBirthParam, encodeBirthParam, validatePaidBirth, sanitizeName, paidHref } = await import('../../lib/paid/birth');
  const { MemoryBillingStore, setBillingStoreForTest } = await import('../../lib/billing/store');
  const ledger = await import('../../lib/billing/ledger');
  const svc = await import('../../lib/paid/service');
  const { renderMingshuPdf, cjkSegments } = await import('../../lib/paid/pdf/render');

  // ── 1. 2027 丁未 & 流年四化 ──
  assert.equal(L.TARGET_YEAR_GANZHI, '丁未');
  assert.equal(L.YEAR_SIHUA_TEXT, '太阴化禄、天同化权、天机化科、巨门化忌');

  // ── 2. 流月命宫（斗君法）与 iztro horoscope().monthly 逐月一致 ──
  const BR = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const samples = [
    { year: 1990, month: 5, day: 12, hour: 6, gender: 'male' as const },
    { year: 1985, month: 11, day: 3, hour: 0, gender: 'female' as const },
    { year: 2001, month: 2, day: 28, hour: 11, gender: 'male' as const },
    { year: 1977, month: 8, day: 20, hour: 3, gender: 'female' as const },
    { year: 1995, month: 1, day: 15, hour: 9, gender: 'male' as const },
  ];
  for (const b of samples) {
    const chart = generateChart(b);
    const facts = L.buildLiunianFacts(chart);
    const a = astro.bySolar(`${b.year}-${b.month}-${b.day}`, b.hour, b.gender === 'male' ? '男' : '女', true, 'zh-CN');
    for (const m of facts.months) {
      const sol = Lunar.fromYmd(2027, m.month, 15).getSolar();
      const hz = a.horoscope(`${sol.getYear()}-${sol.getMonth()}-${sol.getDay()}`, b.hour);
      assert.equal(m.mingBranchName, a.palaces[hz.monthly.index].earthlyBranch, `${encodeBirthParam(b)} ${m.name} 流月命宫`);
      assert.equal(m.stemName, hz.monthly.heavenlyStem, `${encodeBirthParam(b)} ${m.name} 流月天干`);
    }
    assert.equal(facts.months.length, 12);
    assert.equal(facts.yearMingBranch, 7, '丁未年流年命宫在未');
    assert.equal(facts.months[0].solarStart, '2027-02-06', '正月初一');
    assert.equal(facts.months[11].solarEnd, '2028-01-25', '腊月最后一天');
    // 吉凶标记与分数一致
    for (const m of facts.months) assert.equal(m.level, L.levelFromScore(m.score));
    // 大限：2027 虚岁所在大限
    const age = 2027 - chart.lunarInfo.lunarYear + 1;
    if (facts.daxian.ageRange) assert.ok(age >= facts.daxian.ageRange[0] && age <= facts.daxian.ageRange[1]);
  }
  assert.equal(L.levelFromScore(2), '吉');
  assert.equal(L.levelFromScore(1.5), '平');
  assert.equal(L.levelFromScore(-2), '凶');

  // ── 3. 出生参数 ──
  assert.deepEqual(decodeBirthParam('1990-5-12-6-m'), { year: 1990, month: 5, day: 12, hour: 6, gender: 'male' });
  assert.equal(decodeBirthParam('1990-2-30-6-m'), null, '不存在的日期');
  assert.equal(decodeBirthParam('1990-5-12-12-m'), null, '时辰越界');
  assert.equal(validatePaidBirth({ year: 1990, month: 5, day: 12, hour: 6, gender: 'x' }), null);
  assert.equal(sanitizeName('<b>林清和</b>\u0000超过十六个字的名字超过十六个字的名字'), 'b林清和/b超过十六个字的名字超过'.slice(0, 16));
  assert.equal(paidHref('/liunian/2027', { year: 1990, month: 5, day: 12, hour: 6, gender: 'male', name: '林' }), '/liunian/2027?b=1990-5-12-6-m&n=%E6%9E%97');

  // ── 4. 付费墙：锁住时一个字都不下发 ──
  const store = new MemoryBillingStore();
  setBillingStoreForTest(store);
  const birth = samples[0];
  const report = await svc.getOrCreateLiunianReport(birth);
  assert.equal(report.source, 'mock');
  assert.ok(report.overview.length >= 2);
  const locked = buildLiunianView(report, false);
  const lockedJson = JSON.stringify(locked);
  assert.equal(locked.unlocked, false);
  assert.equal(locked.price, 99);
  assert.equal(locked.overviewLead, report.overview[0], '第一段总论免费');
  assert.equal(locked.months.length, 12, '12 个月标记免费');
  assert.ok(locked.months.every(m => ['吉', '平', '凶'].includes(m.level)));
  assert.equal(locked.full, undefined);
  assert.ok(locked.months.every(m => m.text === undefined && m.basis === undefined && m.natalPalace === undefined));
  for (const p of report.overview.slice(1)) assert.ok(!lockedJson.includes(p), '后续总论不得出现在预览里');
  for (const m of report.months) assert.ok(!lockedJson.includes(m.text), '流月正文不得出现在预览里');
  for (const v of Object.values(report.aspects)) assert.ok(!lockedJson.includes(v), '四个面向不得出现在预览里');
  for (const k of report.keyMonths) assert.ok(!lockedJson.includes(k.text), '关键月份不得出现在预览里');
  const unlockedView = buildLiunianView(report, true);
  assert.ok(unlockedView.full);
  assert.equal(unlockedView.full.overviewRest.length, report.overview.length - 1);
  assert.ok(unlockedView.months.every(m => typeof m.text === 'string' && m.text.length > 0));

  // ── 5. 扣费流程：预览不扣、解锁扣 99、再次解锁不扣、余额不足不解锁 ──
  const uid = 'flow-user';
  const preview = await svc.getLiunianView(uid, birth);
  assert.equal(preview.unlocked, false);
  assert.equal((await ledger.loadWallet(uid)).balance, 50, '预览不扣费');
  await assert.rejects(svc.unlockLiunian(uid, birth), (e: unknown) => e instanceof svc.PaidError && e.status === 402 && e.extra.required === 99);
  assert.equal((await ledger.loadWallet(uid)).balance, 50, '余额不足时不扣');
  assert.equal((await svc.getLiunianView(uid, birth)).unlocked, false);
  await ledger.addCredits(uid, 300, '测试充值', 'grant');
  const u1 = await svc.unlockLiunian(uid, birth);
  assert.equal(u1.charged, 99);
  assert.equal(u1.balance, 251);
  assert.equal(u1.view.unlocked, true);
  const u2 = await svc.unlockLiunian(uid, birth);
  assert.equal(u2.charged, 0, '重复解锁不重复扣');
  assert.equal(u2.balance, 251);
  const reopened = await svc.getLiunianView(uid, birth);
  assert.equal(reopened.unlocked, true, '再次进入直接看全文');
  assert.equal((await ledger.loadWallet(uid)).balance, 251, '再次进入不扣费');
  // 换一张盘要另外付费；换个用户看同一张盘也要付费
  assert.equal((await svc.getLiunianView(uid, samples[1])).unlocked, false);
  assert.equal((await svc.getLiunianView('other-user', birth)).unlocked, false);

  // ── 6. 命书：未购买不能下载；购买扣 199 一次；已解锁流年则收录 ──
  await assert.rejects(svc.loadMingshuBundle(uid, birth), (e: unknown) => e instanceof svc.PaidError && e.status === 403);
  await assert.rejects(svc.purchaseMingshu('poor-user', birth), (e: unknown) => e instanceof svc.PaidError && e.status === 402);
  const st0 = await svc.getMingshuStatus(uid, birth);
  assert.deepEqual([st0.unlocked, st0.liunianUnlocked, st0.price], [false, true, 199]);
  const p1 = await svc.purchaseMingshu(uid, birth);
  assert.equal(p1.charged, 199);
  assert.equal(p1.balance, 52);
  const p2 = await svc.purchaseMingshu(uid, birth);
  assert.equal(p2.charged, 0, '重复购买不重复扣');
  assert.equal((await ledger.loadWallet(uid)).balance, 52);
  const bundle = await svc.loadMingshuBundle(uid, birth);
  assert.ok(bundle.liunian, '已解锁流年报告时命书收录流年');
  assert.equal(bundle.content.palaces.length, 12);

  // ── 7. PDF：能生成、页数合理、中文字体嵌入 ──
  const pdf = await renderMingshuPdf({ name: '林清和', genderLabel: '乾造', solarText: '公历 1990 年 5 月 12 日', issueDate: '2026 年 12 月', facts: bundle.facts, patterns: bundle.patterns, content: bundle.content, liunian: bundle.liunian });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  const raw = pdf.toString('latin1');
  const pages = (raw.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  assert.ok(pages >= 30 && pages % 2 === 0, `命书页数 ${pages}`);
  assert.ok(/FontFile2/.test(raw) && /NotoSerifSC/.test(raw), '嵌入了 Noto Serif SC');
  // 姓名里的生僻字（字库外）替换为 □，不会生成缺字方块乱码
  const pdf2 = await renderMingshuPdf({ name: '𠀀测', genderLabel: '坤造', solarText: 'x', issueDate: 'x', facts: bundle.facts, patterns: bundle.patterns, content: bundle.content, liunian: null });
  assert.equal(pdf2.subarray(0, 5).toString(), '%PDF-');
  assert.deepEqual(cjkSegments('大限，化忌（巨门）。'), ['大', '限，', '化', '忌', '（巨', '门）。']);

  // ── 8. AI 返回校验：缺字段就报错（不扣费、不缓存） ──
  assert.throws(() => validateLiunianAi({ overview: ['只有一段'] }, []));
  assert.throws(() => validateLiunianAi({ overview: ['a', 'b'], months: [{ month: 1, text: 'x' }], aspects: {} }, []));
  const okAi = validateLiunianAi({
    overview: ['a', 'b'],
    months: Array.from({ length: 12 }, (_, i) => ({ month: i + 1, text: `m${i + 1}` })),
    keyMonths: [{ month: 3, kind: 'good', text: 'k' }, { month: 9, kind: 'good', text: '不在规则选出的关键月份里，应丢弃' }],
    aspects: { career: 'c', wealth: 'w', love: 'l', health: 'h' },
  }, [3]);
  assert.deepEqual(okAi.keyMonths.map(k => k.month), [3]);
  assert.throws(() => validateMingshuAi({ summary: ['s'], palaces: [], daxian: { text: 'd' } }, L.PALACE_ROLES));

  setBillingStoreForTest(null);
  console.log('paid-liunian: ok');
}

main().catch(e => { console.error(e); process.exit(1); });
