import type { CSSProperties } from 'react';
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

/** Os degraus com alguém, e a parte da cena que cada um ocupa: quem divide o degrau precisa de mais, e ninguém passa da metade */
function listSteps(ranked: Ranked[]) {
  const steps = STEPS.map(place => ({ place, winners: ranked.filter(other => other.place === place) })).filter(({ winners }) => winners.length > 0);
  const getShare = ({ winners }: typeof steps[number]) => winners.length > 1 ? 1.4 : 1;
  const total = steps.reduce((sum, step) => sum + getShare(step), 0);
  return steps.map(step => ({ ...step, width: Math.min(0.5, getShare(step) / total) }));
}

/** Quem aparece com nome no pódio */
export const listNamed = (ranked: Ranked[]) => listSteps(ranked).flatMap(({ winners }) => winners.length > MAX_NAMES ? [] : winners);

/** Texto comprido encolhe até caber: quebrado no meio da palavra, não se lê de longe */
const shrink = (fit: number) => ({ '--fit': Math.max(0.6, Math.min(1, fit)) }) as CSSProperties;
/** Quantas letras cabem em uma cena inteira, no tamanho normal de cada texto */
const NAME_LETTERS = 30;
const RESULT_LETTERS = 25.5;

/** A pessoa. Na equipe, uma mulher e um homem, a não ser que ela seja toda de um dos dois. */
const listFigures = ({ isWoman, members }: Entrant) =>
  members ? [members.some(member => member.isWoman), !members.some(member => !member.isWoman)] : [isWoman];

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
  // Todos os nomes do mesmo tamanho: manda a palavra mais apertada
  const nameFit = Math.min(...steps.flatMap(({ winners, width }) => winners.length > MAX_NAMES ? [] :
    winners.flatMap(({ id }) => people.get(id)!.name.split(' ')).map(word => NAME_LETTERS * width / word.length)));
  return (
    <div className="podium" aria-hidden>
      <div className={`podium-scene is-${situation}`}>
        {isPartial(situation) && <span className="podium-partial">Parcial</span>}
        <div className="podium-steps" style={{ ...shrink(nameFit), gridTemplateColumns: steps.map(({ width }) => `minmax(0, ${width}fr)`).join(' ') }}>
          {steps.map(({ place, winners, width }, index) => {
            const step = { className: `is-${place}`, style: { gridColumn: index + 1, animationDelay: `${(3 - place) * 120}ms` } };
            const [{ result, detail }] = winners;
            // Os dois terceiros do mata-mata perderam jogos diferentes: o placar vai com cada nome, e a placa diz a fase
            const isSame = winners.every(winner => winner.result === result);
            const plate = isSame ? result : detail ?? result;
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
                {winners.length > MAX_NAMES ? <strong>{winners.length} empatados</strong> : winners.map(winner => {
                  const { name, branchName } = people.get(winner.id)!;
                  return <span key={winner.id}><strong>{name}</strong>{branchName}{winners.length > 1 && <b>{isSame ? winner.detail : winner.result}</b>}</span>;
                })}
              </div>,
              <div key={`${place}-result`} {...step} className="podium-result">
                <strong style={shrink(RESULT_LETTERS * width / plate.length)}>{plate}</strong>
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
