import { useState } from 'react';
import { Plus } from 'lucide-react';
import { PaymentStatus } from '@academy/shared';
import { BillingHelp } from '@/components/payments/BillingHelp';
import { PaymentFormModal } from '@/components/payments/PaymentFormModal';
import { PaymentsTable } from '@/components/payments/PaymentsTable';
import { ExportButton } from '@/components/reports/ExportButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { PageTabs, usePageTab, type PageTab } from '@/components/ui/page-tabs';
import { Pagination } from '@/components/ui/pagination';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { usePaymentReturn } from '@/hooks/usePaymentReturn';
import { usePayments, usePaymentStats } from '@/hooks/usePayments';
import { formatMoney } from '@/lib/payments';

const STATUS_OF_TAB: Record<string, PaymentStatus | undefined> = { zalegle: PaymentStatus.OVERDUE, oczekuja: PaymentStatus.PENDING, zaplacone: PaymentStatus.PAID };

export function PaymentsPage() {
  usePaymentReturn();
  const { data: stats } = usePaymentStats();
  // Kwoty w zakładkach zastępują osobne kafelki i wykres
  const tabs: PageTab[] = [
    { id: 'wszystkie', label: 'Wszystkie', hint: stats && formatMoney(stats.totalAmount) },
    { id: 'zalegle', label: 'Zaległe', hint: stats && formatMoney(stats.overdueAmount) },
    { id: 'oczekuja', label: 'Oczekują', hint: stats && formatMoney(stats.pendingAmount) },
    { id: 'zaplacone', label: 'Zapłacone', hint: stats && formatMoney(stats.paidAmount) },
  ];
  const tab = usePageTab(tabs);
  // Klucz: zmiana zakładki zaczyna od pierwszej strony
  return <PaymentsView key={tab} tabs={tabs} tab={tab} />;
}

function PaymentsView({ tabs, tab }: { tabs: PageTab[]; tab: string }) {
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const status = STATUS_OF_TAB[tab];
  const phrase = useDebouncedValue(search.trim());
  const { data, isLoading, isError } = usePayments({ status, search: phrase || undefined, page, limit: 25 });

  return (
    <div className="space-y-5">
      <PageHeader title="Płatności" meta={<BillingHelp />}>
        <ExportButton type="payments" params={{ status }} />
        <Button onClick={() => setCreating(true)}><Plus /> Nowa płatność</Button>
      </PageHeader>
      <PageTabs tabs={tabs} active={tab} label="Status płatności" />
      <Input
        type="search"
        aria-label="Szukaj płatności"
        placeholder="Szukaj ucznia lub opisu…"
        value={search}
        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        className="max-w-sm"
      />
      {isError && <p role="alert" className="text-sm text-destructive">Nie udało się pobrać płatności.</p>}
      {isLoading ? <p className="py-10 text-center text-sm text-muted-foreground">Ładowanie…</p> : (
        <PaymentsTable payments={data?.data ?? []} empty={phrase ? 'Żadna płatność nie pasuje do wyszukiwania.' : 'Brak płatności.'} />
      )}
      {data && <Pagination page={page} limit={data.limit} total={data.total} onChange={setPage} />}
      <PaymentFormModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
