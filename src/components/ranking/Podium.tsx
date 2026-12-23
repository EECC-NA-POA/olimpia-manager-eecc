import { Figure, getTeamColors, paint } from '@/components/venue/Piece';
import type { Entrant } from '@/hooks/useEntrants';
import type { Ranked, Situation } from '@/lib/ranking';
import '@/styles/board.css';
import '@/styles/boards/podium.css';

/** O primeiro lugar no meio */
const STEPS = [2, 1, 3];
/** Mais gente do que isto no mesmo degrau não cabe: o pódio diz quantos são, e os nomes ficam na lista */
const MAX_NAMES = 3;
/** Três equipes empatadas */
const MAX_FIGURES = 6;

const listSteps = (ranked: Ranked[]) => STEPS
  .map(place => ({ place, winners: ranked.filter(other => other.place === place) }))
  .filter(({ winners }) => winners.length > 0);

/** Quem aparece com nome no pódio */
export const listNamed = (ranked: Ranked[]) => listSteps(ranked).flatMap(({ winners }) => winners.length > MAX_NAMES ? [] : winners);

/** Uma pessoa, ou uma mulher e um homem no lugar da equipe */
const listFigures = ({ isWoman, members }: Entrant) => members ? [true, false] : [isWoman];

interface PodiumProps {
  ranked: Ranked[];
  people: Map<string, Entrant>;
  /** O que mais importa agora */
  situation: Situation['kind'];
}

/** Com empate já não muda: só falta a organização decidir */
const isPartial = (situation: Situation['kind']) => situation !== 'ready' && situation !== 'tie';

/** Quem sobe, em desenho. O leitor de tela lê o mesmo na lista. */
export function Podium({ ranked, people, situation }: PodiumProps) {
  const getColor = getTeamColors([...people.values()].map(({ branchName }) => branchName));
  const steps = listSteps(ranked);
  return (
    <div className="podium" aria-hidden>
      <div className={`podium-scene is-${situation}`}>
        {isPartial(situation) && <span className="podium-partial">Parcial</span>}
        {/* Quem divide o degrau precisa de mais largura para os nomes */}
        <div className="podium-steps" style={{ gridTemplateColumns: steps.map(({ winners }) => `minmax(0, ${winners.length > 1 ? 1.4 : 1}fr)`).join(' '), maxWidth: `${steps.length * 50}%` }}>
          {steps.map(({ place, winners }, index) => {
            const step = { className: `is-${place}`, style: { gridColumn: index + 1, animationDelay: `${(3 - place) * 120}ms` } };
            const [{ result, detail }] = winners;
            const figures = winners.flatMap(({ id }) => {
              const entrant = people.get(id)!;
              return listFigures(entrant).map(isWoman => ({ isWoman, color: getColor(entrant.branchName) }));
            }).slice(0, MAX_FIGURES);
            return [
              <div key={`${place}-top`} {...step} className={`podium-top is-${place}`}>
                <span className="podium-people">
                  {figures.map(({ isWoman, color }, position) => <span key={position} style={paint(color)}><Figure pose="win" isWoman={isWoman} /></span>)}
                </span>
                <strong className="podium-number">{place}º</strong>
              </div>,
              <div key={`${place}-names`} {...step} className={`podium-names is-${place}`}>
                {winners.length > MAX_NAMES ? <strong>{winners.length} empatados</strong> : winners.map(({ id, detail: ownDetail }) => {
                  const { name, branchName } = people.get(id)!;
                  return <span key={id}><strong>{name}</strong>{branchName}{winners.length > 1 && ownDetail && <b>{ownDetail}</b>}</span>;
                })}
              </div>,
              <div key={`${place}-result`} {...step} className="podium-result">
                <strong className={result.length > 8 ? 'is-long' : undefined}>{result}</strong>
                {winners.length === 1 && detail}
                {winners.some(({ isConfirmed, isOpen }) => !isConfirmed && !isOpen) && <span>Falta conferir</span>}
              </div>,
            ];
          })}
        </div>
      </div>
    </div>
  );
}
