import { TeacherHours } from '@/components/teachers/TeacherHours';
import { PageHeader } from '@/components/ui/page-header';
import { useAuthStore } from '@/store/auth.store';

export function TeacherStatsPage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return (
    <div className="space-y-6">
      <PageHeader title="Godziny" meta={<span>Podstawa do rozliczenia ze szkołą</span>} />
      <TeacherHours teacherId={user.id} />
    </div>
  );
}
