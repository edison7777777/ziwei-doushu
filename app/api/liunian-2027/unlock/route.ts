import { NextResponse } from 'next/server';
import { getOrCreateUid } from '@/lib/billing/identity';
import { validatePaidBirth } from '@/lib/paid/birth';
import { errorResponse } from '@/lib/paid/http';
import { unlockLiunian } from '@/lib/paid/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 180;

/** 扣灵签解锁流年报告；同一张盘重复调用不重复扣费 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { birth?: unknown } | null;
    const birth = validatePaidBirth(body?.birth);
    if (!birth) return NextResponse.json({ error: '出生信息无效' }, { status: 400 });
    const uid = await getOrCreateUid();
    const { view, charged, balance } = await unlockLiunian(uid, birth);
    return NextResponse.json({ ...view, charged, balance });
  } catch (e) {
    return errorResponse(e);
  }
}
