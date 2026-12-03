import { NextResponse } from 'next/server';
import { CREDIT_COST } from '@/lib/billing/credits';
import { addCredits, isMockBillingEnabled, loadWallet, MOCK_TOPUP_AMOUNT } from '@/lib/billing/ledger';
import { getOrCreateUid } from '@/lib/billing/identity';
import { errorResponse } from '@/lib/paid/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 钱包概况：余额、最近流水、两个付费功能的价格、是否开放模拟充值 */
export async function GET() {
  try {
    const uid = await getOrCreateUid();
    const w = await loadWallet(uid);
    return NextResponse.json({
      balance: w.balance,
      records: w.records.slice(0, 8),
      mockEnabled: isMockBillingEnabled(),
      prices: {
        liunian_2027_report: CREDIT_COST.liunian_2027_report,
        mingshu_pdf: CREDIT_COST.mingshu_pdf,
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}

/** 开源版不含真实充值；仅在模拟模式下提供「测试充值」 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { action?: string };
    if (body.action !== 'mock_topup') return NextResponse.json({ error: '不支持的操作' }, { status: 400 });
    if (!isMockBillingEnabled()) return NextResponse.json({ error: '充值服务暂未开放' }, { status: 403 });
    const uid = await getOrCreateUid();
    const w = await addCredits(uid, MOCK_TOPUP_AMOUNT, `测试充值 +${MOCK_TOPUP_AMOUNT} 灵签（模拟）`, 'grant');
    return NextResponse.json({ balance: w.balance });
  } catch (e) {
    return errorResponse(e);
  }
}
