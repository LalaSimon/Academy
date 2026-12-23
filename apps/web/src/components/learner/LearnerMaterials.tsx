import { MaterialRows } from '@/components/materials/MaterialRows';
import { EmptyState, Section } from '@/components/ui/section';
import { useGroupMaterials } from '@/hooks/useMaterials';
import type { UserDetail } from '@/hooks/useUsers';

function GroupMaterials({ id, name }: { id: string; name: string }) {
  const { data, isLoading } = useGroupMaterials(id);
  return (
    <Section title={name}>
      {isLoading ? <p className="text-sm text-muted-foreground">Ładowanie…</p> : data?.length ? <MaterialRows materials={data} /> : (
        <p className="text-sm text-muted-foreground">Brak materiałów w tej grupie.</p>
      )}
    </Section>
  );
}

export function LearnerMaterials({ profile }: { profile: UserDetail | undefined }) {
  if (!profile) return <p className="text-sm text-muted-foreground">Ładowanie…</p>;
  if (profile.studentGroups.length === 0) return <EmptyState>Materiały pojawią się po zapisaniu do grupy.</EmptyState>;
  return (
    <div className="space-y-8">
      {profile.studentGroups.map(({ group }) => <GroupMaterials key={group.id} id={group.id} name={group.name} />)}
    </div>
  );
}
