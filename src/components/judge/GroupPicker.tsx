import { Check, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { countEntrants } from '@/lib/planText';

export interface GroupOption {
  value: string;
  label: string;
  /** Quantas pessoas são e quantas ainda têm o que fazer */
  count: number;
  left: number;
}

const describe = ({ count, left }: GroupOption) =>
  left === 0 ? 'Terminou' : left < count ? `Já começou, ${left === 1 ? 'falta' : 'faltam'} ${left}` : countEntrants(count, false);

/** Qual grupo este celular vai chamar. Dois juízes podem estar em grupos diferentes. */
export const GroupPicker = ({ title, groups, onPick }: { title: string; groups: GroupOption[]; onPick: (value: string) => void }) => {
  const suggested = groups.find(({ left }) => left > 0);
  return (
    <div className="space-y-3">
      <p className="text-xl font-bold">{title}</p>
      {groups.map(group => (
        <button
          key={group.value}
          type="button"
          onClick={() => onPick(group.value)}
          className={cn(
            'flex min-h-[72px] w-full items-center gap-3 rounded-lg border-2 px-4 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            group === suggested ? 'border-primary bg-primary/10' : 'border-input bg-white',
          )}
        >
          <span className="min-w-0 flex-1">
            <span className="block font-display text-2xl font-bold leading-7">{group.label}</span>
            <span className="block text-gray-700">{describe(group)}</span>
          </span>
          {group.left === 0 ? <Check className="h-6 w-6 shrink-0 text-primary" aria-hidden /> : <ChevronRight className="h-6 w-6 shrink-0 text-primary" aria-hidden />}
        </button>
      ))}
    </div>
  );
};
