import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { courseLabel } from '@academy/shared';
import { startOfDay } from 'date-fns';
import { ClassList } from '@/components/classes/ClassList';
import { ClassPanel } from '@/components/classes/ClassPanel';
import { MaterialsPanel } from '@/components/materials/MaterialsPanel';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, RowList, Section } from '@/components/ui/section';
import { useClasses } from '@/hooks/useClasses';
import { useGroup } from '@/hooks/useGroups';
import { useAssignMaterialToGroup, useGroupMaterials, useUnassignMaterialFromGroup } from '@/hooks/useMaterials';
import { useNow } from '@/hooks/useNow';
import { scheduleLabel } from '@/lib/groups';

const BACK = { to: '/teacher/groups', label: 'Grupy' };

export function TeacherGroupDetailPage() {
  const { groupId = '' } = useParams();
  const now = useNow();
  const [openId, setOpenId] = useState<string | null>(null);
  // Backend odrzuci 403, jeśli to nie jest grupa tego nauczyciela
  const { data: group, isLoading, isError } = useGroup(groupId);
  const { data: materials } = useGroupMaterials(groupId);
  const { data: classes } = useClasses({ groupId, from: startOfDay(now).toISOString(), limit: 5 });
  const assign = useAssignMaterialToGroup();
  const unassign = useUnassignMaterialFromGroup();

  if (isLoading) return <p className="text-sm text-muted-foreground">Ładowanie…</p>;
  if (isError || !group) {
    return <PageHeader title="Brak grupy" back={BACK} meta={<span>Nie masz dostępu do tej grupy albo ona nie istnieje.</span>} />;
  }

  const students = group.students ?? [];
  const open = classes?.data.find((c) => c.id === openId);

  return (
    <div className="space-y-6">
      <PageHeader
        back={BACK}
        title={group.name}
        meta={
          <>
            <span>{courseLabel(group) || 'Bez poziomu'}</span>
            <span>{scheduleLabel(group.schedules) || 'Brak stałych terminów'}</span>
            {group.description && <span>{group.description}</span>}
          </>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-8">
          <Section title="Najbliższe zajęcia">
            <ClassList hideTeacher flat classes={classes?.data ?? []} onOpen={setOpenId} empty="Brak zaplanowanych zajęć." />
          </Section>
          <Section title="Materiały grupy">
            <MaterialsPanel
              assigned={materials ?? []}
              onAssign={(materialId) => assign.mutate({ materialId, groupId })}
              onRemove={(materialId) => unassign.mutate({ materialId, groupId })}
              isRemoving={unassign.isPending}
            />
          </Section>
        </div>
        <Section title={<>Uczniowie <span className="font-normal text-muted-foreground">{students.length} z {group.maxStudents}</span></>}>
          {students.length === 0 ? <EmptyState>Do tej grupy nie zapisano jeszcze żadnego ucznia.</EmptyState> : (
            <RowList>
              {students.map((gs) => (
                <div key={gs.id} className="px-4 py-3 text-sm">
                  <p className="truncate font-medium">{gs.student.firstName} {gs.student.lastName}</p>
                  <a href={`mailto:${gs.student.email}`} className="block truncate text-muted-foreground hover:underline">{gs.student.email}</a>
                </div>
              ))}
            </RowList>
          )}
        </Section>
      </div>
      {open && <ClassPanel key={open.id} cls={open} manage={false} onClose={() => setOpenId(null)} />}
    </div>
  );
}
