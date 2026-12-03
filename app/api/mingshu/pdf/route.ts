import { NextResponse } from 'next/server';
import { getOrCreateUid } from '@/lib/billing/identity';
import { decodeBirthParam, sanitizeName } from '@/lib/paid/birth';
import { errorResponse } from '@/lib/paid/http';
import { loadMingshuBundle } from '@/lib/paid/service';
import { renderMingshuPdf } from '@/lib/paid/pdf/render';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * 下载命书 PDF（已解锁才可下载；可反复下载，不再扣费）
 * GET /api/mingshu/pdf?b=1990-5-12-6-m&n=姓名
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const birth = decodeBirthParam(url.searchParams.get('b'));
    if (!birth) return NextResponse.json({ error: '出生信息无效' }, { status: 400 });
    const name = sanitizeName(url.searchParams.get('n'));
    const uid = await getOrCreateUid();
    const bundle = await loadMingshuBundle(uid, birth);
    const today = new Date();
    const pdf = await renderMingshuPdf({
      name,
      genderLabel: birth.gender === 'male' ? '乾造' : '坤造',
      solarText: `公历 ${birth.year} 年 ${birth.month} 月 ${birth.day} 日`,
      issueDate: `${today.getFullYear()} 年 ${today.getMonth() + 1} 月`,
      facts: bundle.facts,
      patterns: bundle.patterns,
      content: bundle.content,
      liunian: bundle.liunian,
    });
    const filename = `你的命盘-第01期${name ? `-${name}` : ''}.pdf`;
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="mingshu.pdf"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
