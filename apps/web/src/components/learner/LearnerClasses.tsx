import { useState } from 'react';
import { startOfDay } from 'date-fns';
import { ClassList } from '@/components/classes/ClassList';
import { useClasses } from '@/hooks/useClasses';
import { useNow } from '@/hooks/useNow';
import { LearnerClassSheet } from './LearnerClassSheet';

/** Zaplanowane zajęcia ucznia, grupowe i 1:1. Minione są w zakładce z obecnością. */
export function LearnerClasses({ studentId }: { studentId: string }) {
  const now = useNow();
  const [openId, setOpenId] = useState('');
  const { data, isLoading, isError } = useClasses({ studentId, from: startOfDay(now).toISOString(), limit: 100 });
  const open = data?.data.find((c) => c.id === openId);

  if (isError) return <p role="alert" className="text-sm text-destructive">Nie udało się pobrać zajęć.</p>;
  if (isLoading) return <p className="text-sm text-muted-foreground">Ładowanie…</p>;
  return (
    <>
      <ClassList learner classes={data?.data ?? []} onOpen={setOpenId} empty="Brak zaplanowanych zajęć." />
      {open && <LearnerClassSheet cls={open} onClose={() => setOpenId('')} />}
    </>
  );
}
