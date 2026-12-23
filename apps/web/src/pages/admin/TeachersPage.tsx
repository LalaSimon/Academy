import { Role } from '@academy/shared';
import { UsersTable } from '@/components/users/UsersTable';

export function TeachersPage() {
  return (
    <UsersTable role={Role.TEACHER} title="Nauczyciele" />
  );
}
