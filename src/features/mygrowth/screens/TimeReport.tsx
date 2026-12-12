import { growthText } from '@/features/mygrowth/localization';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { BarChart3, Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import * as XLSX from 'xlsx';
import { buildReportWorkbook } from './reportExport';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { QueryState, PendingNotice } from './Shared';
import { useCapabilities } from './data';
import { reportLabel, localizedMinutes } from '../localization/format';
import { reportRowSchema, levelLabel, formatMinutes, defaultPeriod, type ReportLevel } from './timeReport';

export default function TimeReport() { useTranslation();
  const { user } = useUser(); const caps = useCapabilities();
  const init = defaultPeriod(new Date());
  const [from, setFrom] = useState(init.from); const [to, setTo] = useState(init.to);
  const [level, setLevel] = useState<ReportLevel>('person');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const valid = Boolean(from && to && from <= to);
  const q = useQuery({ queryKey: ['mygrowth-time-report', user?.id, from, to, level], enabled: Boolean(user?.id) && valid, staleTime: 0, gcTime: 0, retry: false,
    queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_time_report', { _from: from, _to: to, _level: level }); if (error) throw error; return z.array(reportRowSchema).parse(data); } });
  const rows = q.data ?? []; const c = caps.data;
  const scope = c?.can_appoint ? growthText("트레이너: 전체 지점") : c?.trainer || c?.manager ? growthText("지정 담당자: 본인 소속 지점") : growthText("직원: 본인 기록");
  const total = rows.reduce((a, r) => ({ online: a.online + r.online_minutes, offline: a.offline + r.offline_minutes, field: a.field + r.field_minutes, manager: a.manager + r.manager_minutes }), { online: 0, offline: 0, field: 0, manager: 0 });
  const hidden = rows.some(r => r.manager_hidden);
  const download = async () => {
    if (exporting || !valid || !user?.id) return;
    setExporting(true); setExportError(false);
    try {
      const { data, error } = await supabase.rpc('mygrowth_time_report', { _from: from, _to: to, _level: level });
      if (error) throw error;
      const current = z.array(reportRowSchema).parse(data);
      if (current.length === 0) throw new Error('empty');
      const workbook = buildReportWorkbook(current, [reportLabel(level), growthText('인원'), growthText('온라인'), growthText('오프라인 교육'), growthText('트레이너 필드 코칭 시간'), growthText('스토어매니저 필드 코칭 시간'), growthText('(일부 비공개)')], [
        [growthText('시작일'), from], [growthText('종료일'), to], [growthText('보고 단위'), reportLabel(level)],
        [growthText('시간 단위'), growthText('분')], [growthText('(일부 비공개)'), growthText('열람 범위 밖의 스토어매니저 필드 코칭 시간은 빈칸으로 두고 해당 줄에 「일부 비공개」로 표시합니다.')],
      ]);
      const blob = new Blob([XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = `교육코칭시간_${from}_${to}_${level}.xlsx`;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setExportError(true); } finally { setExporting(false); }
  };
  return <div className="min-w-0 space-y-6">
    <header className="border-b-2 border-border/80 pb-4"><h1 className="flex items-center gap-2 text-xl sm:text-2xl font-semibold"><BarChart3 className="h-6 w-6"/>{growthText("교육·코칭 시간 보고서")}</h1><p className="text-muted-foreground mt-1">{growthText("기존 기록을 모아 보여주는 읽기 전용 보고서입니다. 열람 범위:")}{scope}</p></header>
    <div className="grid min-w-0 gap-3 sm:grid-cols-3">
      <label className="min-w-0 text-sm">{growthText("시작일")}<Input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className="mt-1"/></label>
      <label className="min-w-0 text-sm">{growthText("종료일")}<Input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} className="mt-1"/></label>
      <div className="min-w-0 text-sm">{growthText("보고 단위")}<Select value={level} onValueChange={v => setLevel(v as ReportLevel)}><SelectTrigger className="mt-1" aria-label={growthText("보고 단위")}><SelectValue/></SelectTrigger><SelectContent>{(['person','branch','region','global'] as const).map(l => <SelectItem key={l} value={l}>{reportLabel(l)}</SelectItem>)}</SelectContent></Select></div>
    </div>
    <div className="flex min-w-0 flex-wrap items-center gap-3"><Button variant="outline" onClick={download} disabled={!valid || q.isFetching || q.isError || rows.length === 0 || exporting}>{exporting ? <Loader2 className="animate-spin"/> : <Download/>}{growthText('내려받기')}</Button>{exportError && <p role="alert" className="text-sm text-destructive">{growthText('파일을 내려받지 못했습니다. 현재 참석·소속·담당 권한을 다시 확인하십시오.')}</p>}</div>
    {!valid ? <p role="alert" className="text-sm text-destructive">{growthText("종료일은 시작일보다 빠를 수 없습니다.")}</p> : <QueryState query={q}>
      <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">
        {[[growthText("온라인 학습시간"), total.online], [growthText("오프라인 교육 참석시간"), total.offline], [growthText("트레이너 필드 코칭 시간"), total.field], [growthText("스토어매니저 필드 코칭 시간"), total.manager]].map(([k, v]) => <div key={k} className="min-w-0 rounded-lg border border-border bg-card p-4"><p className="text-xs text-muted-foreground break-words">{k}</p><p className="mt-2 text-lg font-semibold">{localizedMinutes(Number(v))}</p></div>)}
      </div>
      {rows.length === 0 ? <p className="py-10 text-muted-foreground">{growthText("선택한 기간에 기록이 없습니다.")}</p> :
      <div className="min-w-0 overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr className="border-b-2 border-border/80 text-left text-muted-foreground"><th className="py-3 pr-3 font-medium">{reportLabel(level)}</th><th className="py-3 pr-3 font-medium">{growthText("인원")}</th><th className="py-3 pr-3 font-medium">{growthText("온라인")}</th><th className="py-3 pr-3 font-medium">{growthText("오프라인 교육")}</th><th className="py-3 pr-3 font-medium">{growthText("필드 코칭")}</th><th className="py-3 font-medium">{growthText("스토어매니저 필드 코칭")}</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.scope_key} className="border-b-2 border-border/80"><td className="py-3 pr-3 break-words">{r.scope_label}</td><td className="py-3 pr-3">{r.people}{growthText("명")}</td><td className="py-3 pr-3">{formatMinutes(r.online_minutes)}</td><td className="py-3 pr-3">{formatMinutes(r.offline_minutes)}</td><td className="py-3 pr-3">{formatMinutes(r.field_minutes)}</td><td className="py-3">{formatMinutes(r.manager_minutes)}{r.manager_hidden && <span className="ml-1 text-xs text-muted-foreground">{growthText("(일부 비공개)")}</span>}</td></tr>)}</tbody></table></div>}
      {hidden && <PendingNotice title={growthText("안내")} text={growthText("스토어매니저 필드 코칭 시간은 작성한 스토어매니저와 해당 직원 본인, 트레이너에게 합산됩니다. 코칭 원문은 어떤 경우에도 이 보고서에 나오지 않습니다.")}/>}
      <p className="text-xs text-muted-foreground break-words">{growthText("온라인 시간은 복습을 포함하고 학습 세션마다 최대 30분까지 합산합니다. 수료 강의는 수료 일자가 포함된 기간에 합산하며 수료 전에는 학습 일자를 따릅니다. 교육·코칭은 실제 참석 시간으로 합산합니다. 이전 지점 기록도 현재 담당 직원 기준으로 포함하며 기록 당시 지점은 상세에 남습니다.")}</p>
    </QueryState>}
  </div>;
}
