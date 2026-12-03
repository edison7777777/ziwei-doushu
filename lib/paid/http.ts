import 'server-only';
import { NextResponse } from 'next/server';
import { AiNotConfiguredError } from '../ai/client';
import { PaidError } from './service';

/** 统一错误出口：业务错误带状态码，AI 未配置 503，其余 500（不把内部报错透给前端） */
export function errorResponse(e: unknown): NextResponse {
  if (e instanceof PaidError) return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status });
  if (e instanceof AiNotConfiguredError) return NextResponse.json({ error: 'AI 解读服务暂未开放，请稍后再试' }, { status: 503 });
  console.error('[paid]', e);
  return NextResponse.json({ error: '生成失败，请稍后重试；本次未扣灵签' }, { status: 500 });
}
