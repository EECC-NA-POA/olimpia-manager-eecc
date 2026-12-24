import { Check, ChevronRight } from 'lucide-react';
import { countEntrants } from '@/lib/planText';
import { cn } from '@/lib/utils';
import { bit, t } from '@/i18n/t';

export interface GroupOption {
  value: string;
  label: string;
  count: number;
  /** Quantas pessoas ainda têm o que fazer */
  left: number;
  /** Alguém já foi lançado, também em outro celular */
  isStarted: boolean;
}

const describe = ({ count, left, isStarted }: GroupOption) =>
  left === 0 ? t('Terminou') : isStarted ? t`Já começou, ${left === 1 ? bit`falta` : bit`faltam`} ${left}` : countEntrants(count, false);

interface GroupButtonProps {
  label: string;
  hint: string;
  isDone?: boolean;
  isNext: boolean;
  onClick: () => void;
}

const GroupButton = ({ label, hint, isDone, isNext, onClick }: GroupButtonProps) => {
  const Icon = isDone ? Check : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex min-h-[72px] w-full items-center gap-3 rounded-lg border-2 px-4 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        isNext ? 'border-primary bg-primary/10' : 'border-input bg-white',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block font-display text-2xl font-bold leading-7">{label}</span>
        <span className="block text-gray-700">{hint}</span>
      </span>
      <Icon className="h-6 w-6 shrink-0 text-primary" aria-hidden />
    </button>
  );
};

interface GroupPickerProps {
  title: string;
  groups: GroupOption[];
  onPick: (value: string) => void;
  /** Só com todos os grupos prontos */
  onPickFinal?: () => void;
}

/** Qual grupo este celular vai chamar. Dois juízes podem estar em grupos diferentes. */
export const GroupPicker = ({ title, groups, onPick, onPickFinal }: GroupPickerProps) => {
  const next = groups.find(({ left }) => left > 0);
  return (
    <div className="space-y-3">
      <p className="text-xl font-bold">{title}</p>
      {onPickFinal && <GroupButton label={t('Final')} hint={t('Todos os grupos terminaram')} isNext onClick={onPickFinal} />}
      {groups.map(group => (
        <GroupButton key={group.value} label={group.label} hint={describe(group)} isDone={group.left === 0} isNext={group === next} onClick={() => onPick(group.value)} />
      ))}
    </div>
  );
};
