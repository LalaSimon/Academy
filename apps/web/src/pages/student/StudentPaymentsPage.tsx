import { LearnerPayments } from '@/components/learner/LearnerPayments';
import { PageHeader } from '@/components/ui/page-header';
import { useAuthStore } from '@/store/auth.store';

export default function StudentPaymentsPage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return (
    <div className="space-y-6">
      <PageHeader title="Płatności" />
      <LearnerPayments studentId={user.id} returnPath="/student/payments" />
    </div>
  );
}
