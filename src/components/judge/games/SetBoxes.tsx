import type { CourtSide } from '@/components/venue/CourtBoard';
import { paint } from '@/components/venue/Piece';
import { formatPair, getPartLabel } from '@/lib/gameText';
import { type GameRules, getPart, type Pair, type Side } from '@/lib/sports';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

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
        const text = !isDone ? index === current && t('agora') : set ? formatPair(set, left) : getPart(rules).isMasculine ? t('feito') : t('feita');
        const canPick = !!onPick && isDone;
        const Box = canPick ? 'button' : 'div';
        return (
          <li key={index} className="min-w-0 flex-1">
            <Box
              {...(canPick && { type: 'button' as const, onClick: () => onPick(index) })}
              className={cn('flex h-12 w-full flex-col items-center justify-center rounded-lg border-2 px-1 text-center leading-4', isDone ? 'border-olimpics-green-deep bg-olimpics-green-deep text-white' : index === current ? 'border-primary bg-primary/10' : 'border-input/50 bg-white text-gray-600')}
              style={owner ? paint(owner.color) : undefined}
            >
              {/* Cinco puxadas: a palavra inteira não cabe */}
              <span className={cn('text-[min(.75rem,4vw)]', canPick && 'underline underline-offset-2')}>{isPull && count > 3 ? t`${index + 1}ª` : getPartLabel(rules, index)}</span>
              {/* O nome também não: a cor diz de quem foi */}
              {owner
                ? <span className="mt-0.5 h-4 w-9 rounded bg-[var(--front)] ring-1 ring-white"><span className="sr-only">{owner.name}</span></span>
                : text && <span className={cn('block w-full truncate font-bold', isDone ? 'font-display text-lg leading-5' : 'text-sm leading-5')}>{text}</span>}
            </Box>
          </li>
        );
      })}
    </ol>
  );
}
