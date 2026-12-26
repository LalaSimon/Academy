import { useState } from 'react';
import { Combobox } from '@base-ui/react/combobox';
import { Role } from '@academy/shared';
import { Input } from '@/components/ui/input';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useUsers, type User } from '@/hooks/useUsers';

const SHOWN = 20;

const TEXT = {
  [Role.PARENT]: { label: 'Rodzic', search: 'Szukaj rodzica…', none: 'Nie ma takiego rodzica.' },
  [Role.STUDENT]: { label: 'Uczeń', search: 'Szukaj ucznia…', none: 'Nie ma takiego ucznia.' },
};

export type Person = Pick<User, 'id' | 'firstName' | 'lastName'>;

interface Props {
  role: keyof typeof TEXT;
  value: Person | null;
  onChange: (person: Person | null) => void;
}

/** Searches on the server, so it finds everyone however many people there are. */
export function PersonPicker({ role, value, onChange }: Props) {
  const [text, setText] = useState('');
  const phrase = useDebouncedValue(text.trim());
  const { data, isError } = useUsers({ role, search: phrase || undefined, limit: SHOWN });

  return (
    <Combobox.Root
      items={data?.data ?? []}
      filter={null}
      value={value}
      onValueChange={onChange}
      onInputValueChange={setText}
      itemToStringLabel={(p: Person) => `${p.firstName} ${p.lastName}`}
      isItemEqualToValue={(a: Person, b: Person) => a.id === b.id}
    >
      <Combobox.Input render={<Input />} aria-label={TEXT[role].label} placeholder={TEXT[role].search} />
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={4} align="start" positionMethod="fixed" className="isolate z-50">
          <Combobox.Popup className="max-h-[min(20rem,var(--available-height))] w-(--anchor-width) min-w-64 overflow-y-auto rounded-lg bg-popover p-1 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10">
            <Combobox.Status className="px-2 text-muted-foreground *:block *:py-1.5">
              {isError && <span>Nie udało się pobrać listy.</span>}
              {data?.total === 0 && <span>{TEXT[role].none}</span>}
              {data && data.total > SHOWN && <span>Pokazuję {SHOWN} z {data.total}. Wpisz nazwisko lub e-mail.</span>}
            </Combobox.Status>
            <Combobox.List>
              {(p: User) => (
                <Combobox.Item key={p.id} value={p} className="cursor-default rounded-md px-2 py-1.5 outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground">
                  <span className="block font-medium">{p.firstName} {p.lastName}</span>
                  <span className="block truncate text-muted-foreground">{p.email}</span>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
