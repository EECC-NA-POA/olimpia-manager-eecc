import type { CourtSide } from '@/components/venue/CourtBoard';
import { paint } from '@/components/venue/Piece';
import { formatPair, getPartLabel } from '@/lib/gameText';
import { type GameRules, getPart, type Pair, type Side } from '@/lib/sports';
import { cn } from '@/lib/utils';

interface SetBoxesProps {
  rules: GameRules;
  sets: (Pair | null)[];
  left?: Side;
  /** O set em jogo. Nulo quando já acabou. */
  current: number | null;
  /** De quem é cada puxada do cabo, que não tem pontos */
  pieces: (CourtSide | null)[];
  /** Para digitar de novo um que já foi */
  onPick?: (index: number) => void;
}

/** Um quadro por set, na ordem. O que não foi jogado fica vazio. */
export function SetBoxes({ rules, sets, left = 0, current, pieces, onPick }: SetBoxesProps) {
  const isPull = rules.sport.unit === rules.sport.part;
  const count = rules.format.melhor_de!;
  return (
    <ol className="flex shrink-0 gap-1.5" aria-label={getPart(rules).many}>
      {Array.from({ length: count }, (_, index) => {
        const set = sets[index];
        const isDone = index < sets.length;
        const owner = isPull && set ? pieces[set[0] > set[1] ? 0 : 1]! : null;
        const text = !isDone ? index === current && 'agora' : owner ? owner.name : set ? formatPair(set, left) : 'feito';
        /** Cinco puxadas: nem a palavra nem o nome cabem, e a cor diz de quem foi */
        const isNarrow = isPull && count > 3;
        const Box = onPick && isDone ? 'button' : 'div';
        return (
          <li key={index} className="min-w-0 flex-1">
            <Box
              {...(onPick && isDone && { type: 'button' as const, onClick: () => onPick(index) })}
              className={cn('flex h-12 w-full flex-col items-center justify-center rounded-lg border-2 px-1 text-center leading-4', isDone ? 'border-olimpics-green-deep bg-olimpics-green-deep text-white' : index === current ? 'border-primary bg-primary/10' : 'border-input/50 bg-white text-gray-600', owner && !isNarrow && 'border-l-8 border-l-[var(--front)] px-0.5')}
              style={owner ? paint(owner.color) : undefined}
            >
              <span className="text-xs">{isNarrow ? `${index + 1}ª` : getPartLabel(rules, index)}</span>
              {isNarrow && owner
                ? <span className="mt-0.5 h-4 w-9 rounded bg-[var(--front)] ring-1 ring-white"><span className="sr-only">{text}</span></span>
                : text && <span className={cn('block w-full truncate font-bold', isDone ? 'font-display text-lg leading-5' : 'text-sm leading-5')}>{text}</span>}
            </Box>
          </li>
        );
      })}
    </ol>
  );
}
