import { NextResponse } from 'next/server';
import { getOrCreateUid } from '@/lib/billing/identity';
import { validatePaidBirth } from '@/lib/paid/birth';
import { errorResponse } from '@/lib/paid/http';
import { getLiunianView } from '@/lib/paid/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 180;

/** 流年报告：未解锁只返回免费预览字段，已解锁返回全文（不扣费） */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { birth?: unknown } | null;
    const birth = validatePaidBirth(body?.birth);
    if (!birth) return NextResponse.json({ error: '出生信息无效' }, { status: 400 });
    const uid = await getOrCreateUid();
    return NextResponse.json(await getLiunianView(uid, birth));
  } catch (e) {
    return errorResponse(e);
  }
}
