import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { type PickablePerson, PersonPicker } from '../PersonPicker';
import { t } from '@/i18n/t';

interface OutsideProps {
  people: PickablePerson[];
  text: string;
  onPick: (id: string) => void;
  onClose: () => void;
}

/** Quem está fora da rodada: um toque põe para dentro */
export const Outside = ({ people, text, onPick, onClose }: OutsideProps) => (
  <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>{t('Quem chegou?')}</DialogTitle>
        <DialogDescription>{text}</DialogDescription>
      </DialogHeader>
      {people.length > 0 && <PersonPicker people={people} onPick={onPick} />}
    </DialogContent>
  </Dialog>
);
