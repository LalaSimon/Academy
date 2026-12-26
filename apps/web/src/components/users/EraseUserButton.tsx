import { Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useEraseUser } from '@/hooks/useEraseUser';
import type { User } from '@/hooks/useUsers';

/** For a profile page: once the person is gone, goes back to their list. */
export function EraseUserButton({ user, listPath }: { user: User; listPath: string }) {
  const navigate = useNavigate();
  const { erase, isPending } = useEraseUser(() => void navigate(listPath, { replace: true }));
  return <Button variant="outline" className="text-destructive" disabled={isPending} onClick={() => erase(user)}><Trash2 /> Usuń</Button>;
}
