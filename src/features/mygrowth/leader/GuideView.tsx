import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { k } from '../uiText';
import { COUNTRIES, TASK_LABELS, weekSpan, type Guide, type GuideFile, type GuideRow } from './guide';

export const countryLabel = (code: string | null) => (code ? k(COUNTRIES[code] ?? code) : k('전체 국가'));
const spanLabel = (row: GuideRow) => k('{{week}}주차', { week: weekSpan(row.weeks) });
/** 목록의 주차 칸: 「2~3주차·4~5주차」. */
export const weeksLabel = (rows: GuideRow[]) => rows.map(spanLabel).join('·');
export const weekSpans = (rows: GuideRow[]) => rows.map(spanLabel);

/** 누를 때마다 서버가 열람 범위를 확인하고 파일을 내려 줍니다. */
export function GuideFileButton({ file }: { file: GuideFile }) {
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<File>();
  const [error, setError] = useState('');
  async function share(prepared: File) {
    try { await navigator.share({ files: [prepared], title: prepared.name }); }
    catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) setError(k('파일을 내려받지 못했습니다.')); }
  }
  async function download() {
    if (ready) return share(ready);
    setBusy(true); setError('');
    try {
      const { data, error: failed } = await supabase.functions.invoke('mygrowth-ll-files', { body: { file: file.id } });
      if (failed || !(data instanceof Blob)) throw new Error();
      const prepared = new File([data], file.filename, { type: data.type });
      // 휴대전화는 저장 창을 열려면 한 번 더 눌러야 합니다.
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [prepared] })) { setReady(prepared); return; }
      const url = URL.createObjectURL(data);
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = file.filename; document.body.appendChild(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch { setError(k('파일을 내려받지 못했습니다.')); }
    finally { setBusy(false); }
  }
  return (
    <span className="inline-flex min-w-0 max-w-full flex-col items-start">
      <Button type="button" variant="link" className="h-auto max-w-full justify-start gap-1.5 whitespace-normal px-0 py-1 text-left text-sm text-foreground underline underline-offset-2" disabled={busy} aria-label={`${file.filename} ${k('내려받기')}`} onClick={() => void download()}>
        <Download className="h-4 w-4 shrink-0" />
        <span className="min-w-0 break-all">{file.filename}{busy ? ` · ${k('확인 중')}` : ready ? ` · ${k('한 번 더 눌러 저장')}` : ''}</span>
      </Button>
      {error && <span role="alert" className="text-xs text-destructive">{error}</span>}
    </span>
  );
}

const head = 'text-xs font-medium text-muted-foreground';
const columns = 'xl:grid-cols-[6rem_minmax(0,1fr)_10rem_14rem]';

/** 등록 구조 그대로의 읽기 전용 화면(트레이너 상세 보기, 러닝리더 주차별 콘텐츠). */
export default function GuideView({ guide, courseBase }: { guide: Guide; courseBase: '/admin' | '/student' }) {
  return (
    <article aria-label={guide.product} className="min-w-0 space-y-4">
      <header className="min-w-0 space-y-1">
        <p className="text-xs text-muted-foreground">{k('{{year}}년 {{month}}월', { year: guide.year, month: guide.month })} · {countryLabel(guide.target_country)}</p>
        <h3 className="break-words text-lg font-semibold">{guide.product}</h3>
      </header>
      <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Main Topic</dt><dd className="min-w-0 whitespace-pre-wrap break-words">{guide.main_topic}</dd>
        <dt className="text-muted-foreground">Monthly meeting</dt><dd className="min-w-0 break-words">{guide.monthly_meeting || '-'}</dd>
      </dl>
      <div className="min-w-0">
        <div aria-hidden="true" className={`hidden gap-4 border-b border-border pb-2 xl:grid ${columns}`}>
          <span className={head}>Week</span><span className={head}>Comments</span><span className={head}>{k('과제')}</span><span className={head}>E-learning</span>
        </div>
        <ul className="min-w-0">{guide.guide_rows.map((row, index) => (
          <li key={index} className={`grid min-w-0 gap-2 border-b-2 border-border/80 py-3 text-sm xl:gap-4 ${columns}`}>
            <p className="font-semibold">{k('{{week}}주차', { week: weekSpan(row.weeks) })}</p>
            <p className="min-w-0 whitespace-pre-wrap break-words">{row.comments || '-'}</p>
            <div className="min-w-0">
              <p className={`${head} xl:hidden`}>{k('과제')}</p>
              <p className="break-words">{row.tasks.length ? row.tasks.map((task) => (task === 'other' ? `${k('기타')}: ${row.other_task}` : k(TASK_LABELS[task]))).join(', ') : '-'}</p>
            </div>
            <div className="min-w-0">
              <p className={`${head} xl:hidden`}>E-learning</p>
              {row.courses.length ? (
                <>
                  <p className="text-xs text-muted-foreground">{row.learning_type === 'new' ? k('신규') : k('복습')}</p>
                  <ul className="min-w-0 space-y-1">{row.courses.map((course) => (
                    <li key={course.id} className="min-w-0 break-words">
                      {course.title ? <Link className="underline underline-offset-2" to={`${courseBase}/courses/${course.id}`}>{course.title}</Link> : <span className="text-muted-foreground">{k('비공개 강의')}</span>}
                    </li>
                  ))}</ul>
                </>
              ) : <p>-</p>}
            </div>
          </li>
        ))}</ul>
      </div>
      {guide.files.length > 0 && (
        <section aria-label={k('관련 자료')} className="min-w-0 space-y-1">
          <h4 className="text-sm font-semibold">{k('관련 자료')}</h4>
          <ul className="min-w-0">{guide.files.map((file) => <li key={file.id} className="min-w-0"><GuideFileButton file={file} /></li>)}</ul>
        </section>
      )}
    </article>
  );
}
