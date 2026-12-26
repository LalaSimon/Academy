import { Link } from 'react-router-dom';
import { LearnerOverview } from '@/components/learner/LearnerOverview';
import { ConsentRequest } from '@/components/parent/ParentConsent';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/section';
import { useParentProfile } from '@/hooks/useParentProfile';

export default function ParentDashboardPage() {
  const { data: profile, isLoading } = useParentProfile();
  const children = profile?.asParent ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title={profile ? `Cześć, ${profile.firstName}` : 'Start'} />
      {isLoading && <p className="text-sm text-muted-foreground">Ładowanie…</p>}
      {profile && children.length === 0 && <EmptyState>Do Twojego konta nie przypisano jeszcze dziecka. Skontaktuj się ze szkołą.</EmptyState>}
      <div className="space-y-12">
        {children.map(({ student: c, consentAt }) => {
          const path = `/parent/children/${c.id}`;
          return (
            <section key={c.id}>
              <h2 className="mb-4 text-lg font-semibold">
                <Link to={path} className="underline-offset-4 hover:underline">{c.firstName} {c.lastName}</Link>
              </h2>
              {c.isMinor && !consentAt && <ConsentRequest child={c} />}
              <LearnerOverview studentId={c.id} paymentsPath={`${path}?widok=platnosci`} attendancePath={`${path}?widok=obecnosc`} classesPath={`${path}?widok=zajecia`} />
            </section>
          );
        })}
      </div>
    </div>
  );
}
