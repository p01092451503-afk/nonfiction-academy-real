import { Link } from 'react-router-dom';
import { ChevronRight, GraduationCap, UsersRound, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { k } from '../uiText';
import { useLeaderBranches } from './data';

/** My Growth 대시보드의 러닝리더 진입점. */
export function LeaderEntries() {
  const entries = [
    { to: '/my-growth/learning-leader', title: 'Learning Leader', note: k('주차별 콘텐츠 · 스케줄 · 리포트'), icon: UsersRound },
    { to: '/my-growth/team-learning', title: 'Team Learning', note: k('우리 지점 학습 현황'), icon: GraduationCap },
  ];
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
      {entries.map((entry) => (
        <Button asChild key={entry.to} variant="growth-summary" className="h-auto min-w-0 justify-between whitespace-normal px-4 py-4">
          <Link to={entry.to}>
            <span className="flex min-w-0 items-center gap-3 text-left">
              <entry.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="min-w-0"><span className="block font-semibold text-foreground">{entry.title}</span><span className="mt-1 block text-xs text-muted-foreground">{entry.note}</span></span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>
        </Button>
      ))}
    </div>
  );
}

/** 스토어매니저: 「후속 필요」 자리의 Learning Leader 팔로업. 숫자는 이번 달 본인 매장 일정 수입니다. */
export function ManagerFollowupCard() {
  const now = new Date();
  const branches = useLeaderBranches(now.getFullYear(), now.getMonth() + 1);
  const count = branches.data?.filter((b) => b.detail).reduce((sum, b) => sum + b.schedule_count, 0);
  return (
    <Button asChild variant="growth-summary" className="h-auto min-h-24 whitespace-normal justify-between px-4 py-4">
      <Link to="/my-growth/leader-followup">
        <div className="min-w-0 text-left">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-success/10 text-success"><ClipboardList className="h-4 w-4" aria-hidden="true" /></span>
          <p className="mt-3 break-keep text-sm text-muted-foreground">{k('Learning Leader 팔로업')}</p>
          <p className="mt-1 text-2xl font-semibold text-foreground">{count ?? '—'}</p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>
    </Button>
  );
}
