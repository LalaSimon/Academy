import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AttendanceForm } from './AttendanceForm';

interface Props {
  open: boolean;
  onClose: () => void;
  classId: string;
  classTitle: string;
}

export function AttendanceModal({ open, onClose, classId, classTitle }: Props) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Lista obecności</DialogTitle>
          <DialogDescription>{classTitle}</DialogDescription>
        </DialogHeader>
        <AttendanceForm classId={classId} />
      </DialogContent>
    </Dialog>
  );
}
