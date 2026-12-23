import { Navigate, useLocation, useParams } from 'react-router-dom';
import { StudentAttendance } from '@/components/attendance/StudentAttendance';
import { LearnerClasses } from '@/components/learner/LearnerClasses';
import { LearnerMaterials } from '@/components/learner/LearnerMaterials';
import { LearnerOverview } from '@/components/learner/LearnerOverview';
import { LearnerPayments } from '@/components/learner/LearnerPayments';
import { PageHeader } from '@/components/ui/page-header';
import { PageTabs, usePageTab, type PageTab } from '@/components/ui/page-tabs';
import { useChildProfile } from '@/hooks/useParentProfile';

const TABS: PageTab[] = [
  { id: 'przeglad', label: 'Przegląd' },
  { id: 'zajecia', label: 'Zajęcia' },
  { id: 'obecnosc', label: 'Obecność' },
  { id: 'platnosci', label: 'Płatności' },
  { id: 'materialy', label: 'Materiały' },
];

const TAB_OF_PATH: Record<string, string> = { classes: 'zajecia', attendance: 'obecnosc', payments: 'platnosci', materials: 'materialy' };

/** Stare adresy i powrót z bramki płatności (`…/payments?status=success`). */
export function ParentChildRedirect() {
  const { childId, section = '' } = useParams();
  const params = new URLSearchParams(useLocation().search);
  if (TAB_OF_PATH[section]) params.set('widok', TAB_OF_PATH[section]);
  return <Navigate to={{ pathname: `/parent/children/${childId}`, search: params.toString() }} replace />;
}

/** Wszystko o jednym dziecku w jednym miejscu. */
export function ParentChildPage() {
  const { childId = '' } = useParams();
  const tab = usePageTab(TABS);
  const { data: child, isError } = useChildProfile(childId);
  const groups = child?.studentGroups.map((g) => g.group.name).join(', ');

  if (isError) return <PageHeader title="Nie znaleziono dziecka" back={{ to: '/parent/dashboard', label: 'Start' }} />;
  return (
    <div className="space-y-6">
      <PageHeader title={child ? `${child.firstName} ${child.lastName}` : '…'} meta={groups && <span>Grupy: {groups}</span>} />
      <PageTabs tabs={TABS} active={tab} label="Dziecko" />
      {tab === 'przeglad' && <LearnerOverview studentId={childId} paymentsPath="?widok=platnosci" attendancePath="?widok=obecnosc" classesPath="?widok=zajecia" />}
      {tab === 'zajecia' && <LearnerClasses studentId={childId} />}
      {tab === 'obecnosc' && <StudentAttendance studentId={childId} />}
      {tab === 'platnosci' && <LearnerPayments studentId={childId} returnPath={`/parent/children/${childId}/payments`} />}
      {tab === 'materialy' && <LearnerMaterials profile={child} />}
    </div>
  );
}
