import { LearnerOverview } from '@/components/learner/LearnerOverview';
import { PageHeader } from '@/components/ui/page-header';
import { useStudentProfile } from '@/hooks/useStudentProfile';
import { useAuthStore } from '@/store/auth.store';

export default function StudentDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const { data: profile } = useStudentProfile();
  if (!user) return null;
  const groups = profile?.studentGroups.map((g) => g.group.name).join(', ');

  return (
    <div className="space-y-6">
      <PageHeader title={`Cześć, ${user.firstName}`} meta={groups && <span>Twoje grupy: {groups}</span>} />
      <LearnerOverview
        studentId={user.id}
        paymentsPath={user.isMinor ? undefined : '/student/payments'}
        attendancePath="/student/classes?widok=obecnosc"
        classesPath="/student/classes"
      />
    </div>
  );
}
