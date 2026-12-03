'use client';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import BirthForm from '@/components/BirthForm';
import { useHistory } from '@/lib/ziwei/history';
import { formToSearchParams } from '@/lib/ziwei/share';

/** 起盘页：左栏标题与最近起过的盘，右栏 F3 生辰表单 */
export default function ChartEntry({ invalid }: { invalid?: boolean }) {
  const router = useRouter();
  const { history, save, remove } = useHistory();

  return (
    <div className="entry">
      <div className="entry-h">
        <h1>你的命盘<br />立即排盘</h1>
        <p>
          输入公历生日、出生时间与城市。填了出生地，会按经度与均时差换算真太阳时再定时辰；
          晚子时（23 点后）按次日排盘。排盘全部由本仓库 <code>lib/ziwei/algorithm.ts</code> 实算，不需要任何 API Key。
        </p>
        {invalid && <p className="bf-err" role="alert">✕ 地址里的生辰参数不完整或日期无效，请重新填写。</p>}
        {history.length > 0 && (
          <div className="hist">
            <h2>最近起过的盘</h2>
            <ul>
              {history.map(h => (
                <li key={h.id}>
                  <Link href={`/chart?${formToSearchParams(h.form).toString()}`}>{h.label}</Link>
                  <button type="button" onClick={() => remove(h.id)} aria-label={`删除 ${h.label}`}>删除</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <BirthForm
        onSubmit={() => {}}
        onSubmitForm={form => {
          save(form);
          router.push(`/chart?${formToSearchParams(form).toString()}`);
        }}
      />
    </div>
  );
}
