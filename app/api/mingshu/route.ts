import { NextResponse } from 'next/server';
import { getOrCreateUid } from '@/lib/billing/identity';
import { validatePaidBirth } from '@/lib/paid/birth';
import { errorResponse } from '@/lib/paid/http';
import { getMingshuStatus, purchaseMingshu } from '@/lib/paid/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 180;

/**
 * action = status：是否已解锁、余额、流年报告是否已解锁（决定命书是否收录）
 * action = purchase：扣灵签生成命书正文（同一张盘只扣一次），之后用 /api/mingshu/pdf 下载
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { birth?: unknown; action?: string } | null;
    const birth = validatePaidBirth(body?.birth);
    if (!birth) return NextResponse.json({ error: '出生信息无效' }, { status: 400 });
    const uid = await getOrCreateUid();
    if (body?.action === 'purchase') {
      const r = await purchaseMingshu(uid, birth);
      return NextResponse.json({ ...(await getMingshuStatus(uid, birth)), charged: r.charged });
    }
    return NextResponse.json(await getMingshuStatus(uid, birth));
  } catch (e) {
    return errorResponse(e);
  }
}
