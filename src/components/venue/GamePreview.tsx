import { describeFormat, type GameRules, getGoal, getPart } from '@/lib/sports';
import { cn } from '@/lib/utils';
import { VenueMini } from './VenueMini';

/** O lugar do jogo e o placar que o juiz vai preencher: uma caixa por set, ou um bloco por tempo */
export function GamePreview({ rules, isLarge }: { rules: GameRules; isLarge?: boolean }) {
  const { venue, sport: { moves }, format: { melhor_de, ate, tempos, minutos } } = rules;
  const { isMasculine } = getPart(rules);
  const boxes = Array.from({ length: tempos ?? melhor_de }, (_, index) => ({
    order: `${index + 1}${isMasculine ? 'º' : 'ª'}`,
    goal: minutos ?? (ate && getGoal(rules, index).to),
  }));
  return (
    <div className={cn('flex overflow-hidden rounded-lg bg-olimpics-green-deep text-white', isLarge && 'flex-col')} role="img" aria-label={describeFormat(rules)}>
      <VenueMini venue={venue} className={cn('self-center rounded-none', isLarge ? 'h-44 w-full lg:h-72' : 'h-[72px] w-24 min-[350px]:h-24 min-[350px]:w-32')} />
      <div className="flex min-w-0 flex-1 items-center justify-center gap-1 p-2" aria-hidden>
        {moves
          ? <ul className="flex-1 pl-1 text-sm font-semibold leading-5">{moves.map(({ label }) => <li key={label}>{label}</li>)}</ul>
          : boxes.map(({ order, goal }) => (
            <span key={order} className="min-w-0 max-w-14 flex-1 text-center text-xs">
              {goal && boxes.length > 1 && order}
              {/* Puxada e partida não têm até quanto ir: na caixa fica só qual é */}
              <span className="mt-0.5 flex h-11 flex-col items-center justify-center rounded-md bg-[#FFFDF6] leading-3 text-[#15241C] shadow-[0_3px_0_#CDBE9F]">
                <span className="font-display text-2xl font-bold leading-6">{goal ?? order}</span>
                {tempos && 'min'}
              </span>
            </span>
          ))}
      </div>
    </div>
  );
}
