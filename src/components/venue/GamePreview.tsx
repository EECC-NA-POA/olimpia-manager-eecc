import { describeFormat, type GameRules, getGoal, getPart } from '@/lib/sports';
import { VenueMini } from './VenueMini';

/** O lugar do jogo e o placar que o juiz vai preencher: uma caixa por set, ou um bloco por tempo */
export function GamePreview({ rules }: { rules: GameRules }) {
  const { venue, sport: { moves }, format: { melhor_de, tempos, minutos } } = rules;
  const part = getPart(rules);
  const order = part.isMasculine ? 'º' : 'ª';
  // Puxada e partida não têm até quanto ir: a caixa diz só qual é
  const boxes = Array.from({ length: tempos ?? melhor_de }, (_, index) => minutos ?? (rules.format.ate ? getGoal(rules, index).to : `${index + 1}${order}`));
  return (
    <div className="flex overflow-hidden rounded-lg bg-olimpics-green-deep text-white" role="img" aria-label={describeFormat(rules)}>
      <VenueMini venue={venue} className="h-[72px] w-24 self-center rounded-none min-[350px]:h-24 min-[350px]:w-32" />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 p-2" aria-hidden>
        {moves ? (
          <p className="text-sm font-semibold leading-5">{moves.map(({ label }) => <span key={label} className="block">{label}</span>)}</p>
        ) : (
          <div className="flex gap-1">
            {boxes.map((value, index) => (
              <span key={index} className="flex h-11 min-w-0 max-w-14 flex-1 flex-col items-center justify-center rounded-md bg-[#FFFDF6] text-[#15241C] shadow-[0_3px_0_#CDBE9F]">
                <span className="font-display text-2xl font-bold leading-6">{value}</span>
                {tempos && <span className="text-xs leading-3">min</span>}
              </span>
            ))}
          </div>
        )}
        <p className="text-sm leading-4">{describeFormat(rules)}</p>
      </div>
    </div>
  );
}
