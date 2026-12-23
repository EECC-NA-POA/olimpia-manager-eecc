import { formatPair, getPartLabel } from '@/lib/gameText';
import { type GameRules, getPart, type Pair, type Side } from '@/lib/sports';
import { cn } from '@/lib/utils';

interface SetBoxesProps {
  rules: GameRules;
  sets: (Pair | null)[];
  left?: Side;
  /** O set em jogo. Nulo quando já acabou. */
  current: number | null;
  /** O nome curto de cada um, para a puxada do cabo */
  names: [string, string];
  /** Para digitar de novo um que já foi */
  onPick?: (index: number) => void;
}

/** Um quadro por set, na ordem. O que não foi jogado fica vazio. */
export function SetBoxes({ rules, sets, left = 0, current, names, onPick }: SetBoxesProps) {
  const isPull = rules.sport.unit === rules.sport.part;
  return (
    <ol className="flex shrink-0 gap-1.5" aria-label={getPart(rules).many}>
      {Array.from({ length: rules.format.melhor_de! }, (_, index) => {
        const set = sets[index];
        const isDone = index < sets.length;
        const text = !isDone ? index === current && 'agora' : isPull ? names[set![0] > set![1] ? 0 : 1] : set ? formatPair(set, left) : 'feito';
        const Box = onPick && isDone ? 'button' : 'div';
        return (
          <li key={index} className="min-w-0 flex-1">
            <Box
              {...(onPick && isDone && { type: 'button' as const, onClick: () => onPick(index) })}
              className={cn('flex h-12 w-full flex-col items-center justify-center rounded-lg border-2 px-1 text-center leading-4', isDone ? 'border-olimpics-green-deep bg-olimpics-green-deep text-white' : index === current ? 'border-primary bg-primary/10' : 'border-input/50 bg-white text-gray-600')}
            >
              <span className="text-xs">{getPartLabel(rules, index)}</span>
              {text && <span className={cn('block w-full truncate font-bold', isDone ? 'font-display text-lg leading-5' : 'text-sm leading-5')}>{text}</span>}
            </Box>
          </li>
        );
      })}
    </ol>
  );
}
