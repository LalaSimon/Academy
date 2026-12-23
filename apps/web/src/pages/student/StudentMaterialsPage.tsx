import { LearnerMaterials } from '@/components/learner/LearnerMaterials';
import { PageHeader } from '@/components/ui/page-header';
import { useStudentProfile } from '@/hooks/useStudentProfile';

export default function StudentMaterialsPage() {
  const { data } = useStudentProfile();
  return (
    <div className="space-y-6">
      <PageHeader title="Materiały" />
      <LearnerMaterials profile={data} />
    </div>
  );
}
