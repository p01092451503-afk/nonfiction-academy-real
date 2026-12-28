import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import SurveyAdmin, { SurveyResultsPage } from '../survey/SurveyAdmin';
import StaffGrowthStatus, { StaffGrowthPerson } from '../screens/StaffGrowthStatus';
import { useUser } from '@/contexts/UserContext';
import TrainerLeaderAdmin from '../leader/TrainerLeaderAdmin';
import LeaderHome from '../leader/LeaderHome';
import LeaderGuard from '../leader/LeaderGuard';
import TeamLearning from '../leader/TeamLearning';
import ManagerFollowup from '../leader/ManagerFollowup';
import { existingHome, growthLanding } from '../access';
import { useCapabilities } from '../screens/data';
import MyGrowthAssignments from './MyGrowthAssignments';
import MyGrowthRecords from './MyGrowthRecords';
import MyGrowthTraining from './MyGrowthTraining';
import FieldCoachingRecords from './FieldCoachingRecords';
import MyGrowthPlans from './MyGrowthPlans';
import EmployeeHome, { MonthTimeline } from '../screens/Home';
import HomeTasks from '../screens/HomeTasks';
import GrowthList from '../screens/Lists';
import GrowthDetail from '../screens/Detail';
import Workspace, { StaffGuard } from '../screens/Workspace';
import StaffDirectory, { StaffJourney, StaffRecordDetail } from '../screens/StaffJourney';
import MaterialDownload from '../screens/MaterialDownload';
import TimeReport from '../screens/TimeReport';
import GrowthStats from '../screens/GrowthStats';
import TeamGrowth from '../screens/TeamGrowth';
import DevStatus from '../status/DevStatus';
import ReviewAccess from '../status/ReviewAccess';
import KpiAdmin from '../kpi/KpiAdmin';
import KpiGuide from '../kpi/KpiGuide';
import KpiValues from '../kpi/KpiValues';
import { MaterialOverview, OfflineCourses } from './MyGrowthCatalog';
/** 「My Growth」 메뉴의 첫 화면. 트레이너·관리자는 각자의 대시보드로, 직원·스토어매니저·러닝리더는 내 성장 대시보드를 봅니다. */
function GrowthHome() {
  const { roles } = useUser();
  const caps = useCapabilities();
  if (caps.isPending) return null;
  const data = caps.isError ? undefined : caps.data;
  if (data?.trainer || data?.administrator) return <Navigate to={growthLanding(roles, data)} replace/>;
  if (!data) return <Navigate to={existingHome(roles ?? [])} replace/>;
  return <div className="growth-ui min-w-0 space-y-6"><EmployeeHome/><HomeTasks/></div>;
}
export default function MyGrowthScaffold() { return <Routes><Route index element={<GrowthHome/>}/><Route path="kpi" element={<KpiValues/>}/><Route path="workspace/kpi-values" element={<KpiValues/>}/><Route path="workspace/kpi" element={<StaffGuard kind="can_appoint"><KpiAdmin/></StaffGuard>}/><Route path="workspace/kpi/guide" element={<StaffGuard kind="can_appoint"><KpiGuide/></StaffGuard>}/><Route path="timeline/:yyyymm" element={<MonthTimeline/>}/><Route path="learning" element={<Navigate to="/dashboard/courses" replace/>}/><Route path="followup" element={<GrowthList kind="field" followup/>}/><Route path="learning-leader" element={<LeaderGuard><LeaderHome/></LeaderGuard>}/><Route path="team-learning" element={<LeaderGuard><TeamLearning/></LeaderGuard>}/><Route path="leader-followup" element={<StaffGuard kind="manager"><ManagerFollowup/></StaffGuard>}/><Route path="coaching" element={<GrowthList kind="field"/>}/><Route path="manager-coaching" element={<GrowthList kind="manager"/>}/><Route path="detail/:key" element={<GrowthDetail/>}/><Route path="material-download/:ticket" element={<MaterialDownload/>}/><Route path="plans" element={<MyGrowthPlans/>}/><Route path="records" element={<MyGrowthRecords/>}/><Route path="workspace/staff" element={<StaffGuard kind="plans"><StaffDirectory/></StaffGuard>}/><Route path="workspace/staff/:employee" element={<StaffGuard kind="plans"><StaffJourney/></StaffGuard>}/><Route path="workspace/staff/:employee/detail/:training" element={<StaffGuard kind="plans"><StaffRecordDetail/></StaffGuard>}/><Route path="workspace/team" element={<StaffGuard kind="team"><TeamGrowth/></StaffGuard>}/><Route path="workspace" element={<Workspace/>}/><Route path="workspace/assignments" element={<Navigate to="/student" replace/>}/><Route path="workspace/training" element={<Navigate to="/student" replace/>}/><Route path="workspace/coaching" element={<StaffGuard kind="manager"><MyGrowthTraining coaching/></StaffGuard>}/><Route path="workspace/manager-coaching" element={<StaffGuard kind="manager"><MyGrowthTraining manager/></StaffGuard>}/><Route path="workspace/plans" element={<StaffGuard kind="plans"><MyGrowthPlans staffOnly/></StaffGuard>}/><Route path="training" element={<Navigate to="/my-growth/workspace/training" replace/>}/><Route path="assignments" element={<Navigate to="/student" replace/>}/><Route path="stats" element={<StaffGuard kind="can_appoint"><GrowthStats/></StaffGuard>}/><Route path="reports" element={<TimeReport/>}/><Route path="*" element={<Navigate to="/student" replace/>}/></Routes>; }

function InstructorsRedirect() {
  const { pathname } = useLocation();
  const root = pathname.startsWith('/trainer/') ? '/trainer/my-growth' : '/admin/my-growth';
  return <Navigate to={`${root}/workspace/assignments`} replace />;
}

/** Admin-area growth management: education-team screens only, kept inside the admin layout. */
export function AdminGrowthScaffold() { return <Routes><Route path="workspace/manager-coaching" element={<StaffGuard kind="administrator"><MyGrowthTraining manager/></StaffGuard>}/><Route path="workspace/plans" element={<StaffGuard kind="administrator"><MyGrowthPlans staffOnly/></StaffGuard>}/><Route path="material-download/:ticket" element={<StaffGuard kind="can_appoint"><MaterialDownload/></StaffGuard>}/><Route path="workspace/staff" element={<StaffGuard kind="can_appoint"><StaffDirectory/></StaffGuard>}/><Route path="workspace/staff/:employee" element={<StaffGuard kind="can_appoint"><StaffJourney/></StaffGuard>}/><Route path="workspace/staff/:employee/detail/:training" element={<StaffGuard kind="can_appoint"><StaffRecordDetail/></StaffGuard>}/><Route path="status" element={<StaffGuard kind="can_appoint"><DevStatus/></StaffGuard>}/><Route path="review-access" element={<StaffGuard kind="can_appoint"><ReviewAccess/></StaffGuard>}/><Route path="stats" element={<StaffGuard kind="can_appoint"><GrowthStats/></StaffGuard>}/><Route path="reports" element={<TimeReport/>}/><Route path="workspace/team" element={<StaffGuard kind="team"><TeamGrowth/></StaffGuard>}/><Route path="workspace/assignments" element={<StaffGuard kind="can_appoint"><MyGrowthAssignments/></StaffGuard>}/><Route path="workspace/training" element={<StaffGuard kind="can_educate"><MyGrowthTraining/></StaffGuard>}/><Route path="workspace/coaching" element={<StaffGuard kind="can_educate"><FieldCoachingRecords/></StaffGuard>}/><Route path="courses" element={<StaffGuard kind="can_appoint"><OfflineCourses/></StaffGuard>}/><Route path="instructors" element={<InstructorsRedirect/>}/><Route path="materials" element={<StaffGuard kind="can_appoint"><MaterialOverview/></StaffGuard>}/><Route path="learning-leader" element={<StaffGuard kind="can_appoint"><TrainerLeaderAdmin/></StaffGuard>}/><Route path="surveys" element={<StaffGuard kind="can_appoint"><SurveyAdmin/></StaffGuard>}/><Route path="surveys/:survey" element={<StaffGuard kind="can_appoint"><SurveyResultsPage/></StaffGuard>}/><Route path="staff-growth" element={<StaffGuard kind="can_appoint"><StaffGrowthStatus/></StaffGuard>}/><Route path="staff-growth/:employee" element={<StaffGuard kind="can_appoint"><StaffGrowthPerson/></StaffGuard>}/><Route path="*" element={<Navigate to="/admin" replace/>}/></Routes>; }
