import { StudentAttendance } from '@/components/attendance/StudentAttendance';
import { LearnerClasses } from '@/components/learner/LearnerClasses';
import { PageHeader } from '@/components/ui/page-header';
import { PageTabs, usePageTab, type PageTab } from '@/components/ui/page-tabs';
import { useAuthStore } from '@/store/auth.store';

const TABS: PageTab[] = [
  { id: 'plan', label: 'Zaplanowane' },
  { id: 'obecnosc', label: 'Minione i obecność' },
];

export default function StudentClassesPage() {
  const user = useAuthStore((s) => s.user);
  const tab = usePageTab(TABS);
  if (!user) return null;
  return (
    <div className="space-y-6">
      <PageHeader title="Zajęcia" />
      <PageTabs tabs={TABS} active={tab} label="Zajęcia" />
      {tab === 'plan' ? <LearnerClasses studentId={user.id} /> : <StudentAttendance studentId={user.id} />}
    </div>
  );
}
