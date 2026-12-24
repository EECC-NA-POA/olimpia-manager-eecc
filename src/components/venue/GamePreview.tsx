import { describeFormat, type GameRules, getGoal, getPart } from '@/lib/sports';
import { cn } from '@/lib/utils';
import { CourtScene, type CourtSceneProps } from './CourtBoard';
import { bit, rich, t, tSaved } from '@/i18n/t';

interface GamePreviewProps extends Pick<CourtSceneProps, 'modality'> {
  rules: GameRules;
  /** Sozinho na tela: o lugar em cima e o placar embaixo */
  isLarge?: boolean;
}

/** O lugar do jogo e o placar que o juiz vai preencher: uma caixa por set, ou um bloco por tempo */
export function GamePreview({ rules, modality, isLarge }: GamePreviewProps) {
  const { venue, sport: { moves }, format: { melhor_de, ate, tempos, minutos } } = rules;
  const { isMasculine } = getPart(rules);
  const boxes = Array.from({ length: tempos ?? melhor_de }, (_, index) => ({
    order: t`${index + 1}${isMasculine ? bit`º` : bit`ª`}`,
    goal: minutos ?? (ate && getGoal(rules, index).to),
  }));
  return (
    <div className={cn('overflow-hidden bg-olimpics-green-deep text-white', isLarge ? 'rounded-2xl' : 'flex rounded-lg')} role="img" aria-label={describeFormat(rules)}>
      <CourtScene venue={venue} modality={modality} className={cn(!isLarge && 'w-32 shrink-0 self-center min-[350px]:w-40')} />
      <div className={cn('flex min-w-0 flex-1 items-center justify-center gap-1', isLarge ? 'p-3' : 'p-2')} aria-hidden>
        {moves
          ? <ul className={cn('flex-1 text-sm font-semibold leading-5', isLarge ? 'flex flex-wrap justify-center gap-x-4' : 'pl-1')}>{moves.map(({ label }) => <li key={label}>{tSaved(label)}</li>)}</ul>
          : boxes.map(({ order, goal }) => (
            <span key={order} className="min-w-0 max-w-14 flex-1 text-center text-xs">
              {goal && boxes.length > 1 && order}
              {/* Puxada e partida não têm até quanto ir: na caixa fica só qual é */}
              <span className="mt-0.5 flex h-11 flex-col items-center justify-center rounded-md bg-[#FFFDF6] leading-3 text-[#15241C] shadow-[0_3px_0_#CDBE9F]">
                {rich`${<span className="font-display text-2xl font-bold leading-6">{goal ?? order}</span>}${tempos && bit`min`}`}
              </span>
            </span>
          ))}
      </div>
    </div>
  );
}
