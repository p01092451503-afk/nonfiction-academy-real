import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useMyGrowthAccess } from '../useMyGrowthAccess';
import { useCapabilities } from '../screens/data';
import TeamGrowth from '../screens/TeamGrowth';
import { growthText } from '../localization';
import MyGrowthAssignments from '../pages/MyGrowthAssignments';

export function useAdminGrowthTab() {
  const access = useMyGrowthAccess();
  const caps = useCapabilities(access.navigationAllowed);
  return access.navigationAllowed && caps.isSuccess && caps.data.can_appoint;
}

export default function AdminGrowthTab({ name, branchId, employeeId, onClose }: { name: string; branchId?: string; employeeId?: string; onClose: () => void }) {
  const allowed = useAdminGrowthTab();
  const { t } = useTranslation();
  const [tab, setTab] = useState('growth');
  return <Dialog open onOpenChange={v => { if (!v) onClose(); }}><DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-5xl"><DialogHeader><DialogTitle>{name}</DialogTitle><DialogDescription>{t('mg.records')}</DialogDescription></DialogHeader>
    {allowed ? <Tabs value={tab} onValueChange={setTab} className="min-w-0"><TabsList className="h-auto flex min-w-0 flex-wrap justify-start">
      <TabsTrigger value="growth">성장 현황</TabsTrigger>
      {branchId ? <TabsTrigger value="assignments">담당자 지정</TabsTrigger> : <>
        <TabsTrigger value="online">온라인 학습</TabsTrigger><TabsTrigger value="offline">오프라인 교육</TabsTrigger><TabsTrigger value="coaching">코칭</TabsTrigger><TabsTrigger value="plans">실행 계획·후속 결과</TabsTrigger>
      </>}
    </TabsList>
      {['growth', 'online', 'offline', 'coaching', 'plans'].filter(value => !branchId || value === 'growth').map(value => <TabsContent key={value} value={value}><TeamGrowth initialBranch={branchId} employeeId={employeeId} embedded display={value as 'growth' | 'online' | 'offline' | 'coaching' | 'plans'}/></TabsContent>)}
      {branchId && <TabsContent value="assignments"><MyGrowthAssignments branchId={branchId}/></TabsContent>}
    </Tabs> : <p role="alert" className="py-8">{t('mg.noAccess')}</p>}
  </DialogContent></Dialog>;
}
