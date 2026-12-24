import type { CSSProperties } from 'react';
import { Figure, getTeamColors, paint } from '@/components/venue/Piece';
import type { Entrant } from '@/hooks/useEntrants';
import type { Ranked, Situation } from '@/lib/ranking';
import '@/styles/board.css';
import '@/styles/boards/podium.css';
import { t } from '@/i18n/t';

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

/** A largura de um texto dividida pelo tamanho da letra: "i" é estreito, "m" é largo */
const measure = (text: string) => [...text].reduce((sum, letter) => sum + (/[\s.,:()ijltrfI-]/.test(letter) ? 0.26 : /[mwMW]/.test(letter) ? 0.7 : 0.47), 0);
/** Cada palavra, com a cidade e o resto do nome da sede em linhas separadas */
const listWords = (texts: string[]) => texts.flatMap(text => text.split(/\s-\s| /));
/** Quanto disso cabe na cena inteira, com cada texto no tamanho normal dele */
const ROOM = { name: 13.1, branchName: 19, result: 11 };
/** Quanto encolher cada texto para caber em uma parte da cena */
const getFit = (room: number, texts: string[]) => Math.min(1, ...texts.map(text => room / measure(text)));

/** A pessoa. Na equipe, uma mulher e um homem, a não ser que ela seja toda de um dos dois. */
const listFigures = ({ isWoman, members }: Entrant) =>
  members ? [members.some(member => member.isWoman), !members.some(member => !member.isWoman)] : [isWoman];

interface PodiumProps {
  ranked: Ranked[];
  people: Map<string, Entrant>;
  /** O que mais importa agora */
  situation: Situation['kind'];
}

/** Quando só falta a organização decidir, já não muda */
const isPartial = (situation: Situation['kind']) => situation !== 'ready' && situation !== 'decide';

/** Quem sobe, em desenho. O leitor de tela lê o mesmo na lista. */
export function Podium({ ranked, people, situation }: PodiumProps) {
  const getColor = getTeamColors([...people.values()].map(({ branchName }) => branchName));
  const steps = listSteps(ranked);
  // Encolhe até caber, porque palavra partida no meio não se lê de longe. Todos do mesmo tamanho: manda a palavra mais apertada.
  const fitWords = (key: 'name' | 'branchName') => Math.min(...steps.map(({ winners, width }) =>
    winners.length > MAX_NAMES ? 1 : getFit(ROOM[key] * width, listWords(winners.map(({ id }) => people.get(id)![key])))));
  const isRepeated = ({ id, name }: Entrant) => [...people.values()].some(other => other.id !== id && other.name === name);
  return (
    <div className="podium" aria-hidden>
      <div className={`podium-scene is-${situation}`}>
        {isPartial(situation) && <span className="podium-partial">{t('Parcial')}</span>}
        <div
          className="podium-steps"
          style={{ '--name-fit': fitWords('name'), '--branch-fit': fitWords('branchName'), gridTemplateColumns: steps.map(({ width }) => `minmax(min-content, ${width * 100}%)`).join(' ') } as CSSProperties}
        >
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
                <strong className="podium-number">{t`${place}º`}</strong>
              </div>,
              <div key={`${place}-names`} {...step} className={`podium-names is-${place}`}>
                {winners.length > MAX_NAMES ? <strong>{t`${winners.length} empatados`}</strong> : winners.map(winner => {
                  const entrant = people.get(winner.id)!;
                  const lines = [isRepeated(entrant) && entrant.number && t`Nº ${entrant.number}`, ...entrant.branchName.split(/\s-\s/)];
                  return (
                    <span key={winner.id}>
                      <strong>{entrant.name}</strong>
                      {lines.map(line => line && <span key={line}>{line}</span>)}
                      {winners.length > 1 && <b>{isSame ? winner.detail : winner.result}</b>}
                    </span>
                  );
                })}
              </div>,
              <div key={`${place}-result`} {...step} className="podium-result">
                {/* Em uma linha até perder um quarto do tamanho. Depois quebra, e aí manda a palavra maior. */}
                <strong style={{ '--result-fit': Math.min(Math.max(0.75, getFit(ROOM.result * width, [plate])), getFit(ROOM.result * width, listWords([plate]))) } as CSSProperties}>{plate}</strong>
                {winners.length === 1 && detail}
                {winners.some(({ isConfirmed, isOpen }) => !isConfirmed && !isOpen) && <span>{t('Falta conferir')}</span>}
              </div>,
            ];
          })}
        </div>
      </div>
    </div>
  );
}
