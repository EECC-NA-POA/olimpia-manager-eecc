import { type ReactNode, useId, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import type { RaceVenue } from '@/lib/venues';
import { Bib, type BibPiece } from './Bib';
import { Grass } from './Grass';
import { MATERIALS as M } from './materials';
import { Figure, paint } from './Piece';
import { bit, t } from '@/i18n/t';

const WIDTH = 328;
const HEIGHT = 64;
const PATH = 'M164 66C150 48 92 52 90 40S176 34 214 34S276 32 294 24';
const SKY = <path d="M0 34Q70 6 150 26T328 12V0H0Z" fill={M.deck} />;
const Trail = ({ color, isMarked }: { color: string; isMarked?: boolean }) => (
  <g fill="none">
    <path d={PATH} stroke={color} strokeWidth="12" />
    {isMarked && <path d={PATH} stroke="#fff" strokeWidth="1.500" strokeDasharray="7 6" />}
  </g>
);
/** A chegada, lá longe */
const Finish = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M0 0H3V20H0ZM23 0H26V20H23ZM0 0H26V8H0Z" fill={M.deep} />
    <path d="M0 8H26V12H0Z" fill="#fff" /><path d="M0 10H26" stroke={M.ink} strokeWidth="4" strokeDasharray="4 4" />
  </g>
);

const road = (grass: ReactNode) => <>{grass}{SKY}<Trail color={M.asphalt} isMarked /><Finish x={281} y={6} /></>;
const open = () => (
  <>
    <rect width={WIDTH} height={HEIGHT} fill={M.water} />
    <path d="M0 64V52Q80 44 164 52T328 48V64Z" fill={M.sand} />
    <path d="M150 52C120 30 60 40 60 22S150 10 200 14S290 24 286 48" fill="none" stroke="#fff" strokeWidth="2.500" strokeDasharray="7 6" />
    {[[60, 24], [170, 12], [270, 24]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" fill={M.gold} stroke={M.ink} strokeWidth="2" />)}
    <Finish x={277} y={34} />
  </>
);
/** Por onde a prova passa, atrás do pórtico */
const COURSES: Record<RaceVenue, (grass: ReactNode) => ReactNode> = {
  road,
  bike: road,
  trail: grass => <>{grass}{SKY}<Trail color={M.dirt} /><path d="M30 30l12 28H18ZM58 38l9 22H49ZM236 41l9 20h-18ZM262 38l11 24h-22ZM312 41l9 20h-18Z" fill={M.deep} /><Finish x={281} y={6} /></>,
  walk: grass => (
    <>
      {grass}{SKY}<Trail color={M.tile} />
      {[[30, 42, 10], [58, 46, 8], [236, 48, 7], [262, 45, 9], [312, 48, 7]].map(([x, y, r]) => (
        <g key={x}><path d={`M${x} ${y}V${HEIGHT}`} stroke={M.footprint} strokeWidth="4" /><circle cx={x} cy={y} r={r} fill={M.deep} /></g>
      ))}
      <Finish x={281} y={6} />
    </>
  ),
  open,
  pool: open,
  track: grass => (
    <>
      {grass}
      <g fill="none">
        <path d="M82 11H246A21 21 0 0 1 246 53H82A21 21 0 0 1 82 11Z" stroke={M.track} strokeWidth="16" />
        <path d="M82 11H246A21 21 0 0 1 246 53H82A21 21 0 0 1 82 11Z" stroke="#fff" strokeWidth="1.500" />
        <path d="M246 45V61" stroke="#fff" strokeWidth="5" />
      </g>
    </>
  ),
};

/** Uma das provas que largam juntas */
export interface StartRace {
  name: string;
  /** Só na prova de mulheres ou de homens */
  isWoman?: boolean;
}

interface StartSceneProps {
  /** Nulo quando ninguém disse onde é */
  venue: RaceVenue | null;
  /** Cada uma com a sua faixa no papel. Uma só não precisa de legenda. */
  races?: StartRace[];
  hasCourse?: boolean;
  children: ReactNode;
}

/** O pórtico de frente, como o juiz vê: o percurso atrás e a turma na linha */
export function StartScene({ venue, races = [], hasCourse = true, children }: StartSceneProps) {
  const id = useId().replace(/:/g, '');
  return (
    <div className={`start-scene is-${venue}`}>
      {hasCourse && venue && (
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="start-course" aria-hidden>
          {COURSES[venue](<Grass id={id} width={WIDTH} height={HEIGHT} />)}
        </svg>
      )}
      <p className="start-truss" aria-hidden>{t('Largada')}</p>
      <div className="start-ground">
        {races.length > 1 && (
          <ul className="start-legend" aria-label={t('Largam juntas')}>
            {races.map(({ name }, index) => <li key={name}><span className={`start-stripe is-race-${Math.min(index, 3)}`} />{name}</li>)}
          </ul>
        )}
        {children}
      </div>
    </div>
  );
}

/** Papéis pequenos, sem toque. Passou do limite, o último diz quantos faltam. */
export function SmallCrowd({ people, limit = Infinity }: { people: BibPiece[]; limit?: number }) {
  const hidden = people.length > limit ? people.length - limit + 1 : 0;
  return (
    <ul className="start-crowd is-small">
      {people.slice(0, people.length - hidden).map((person, index) => <li key={index}><Bib {...person} /></li>)}
      {hidden > 0 && <li className="start-rest">+{hidden}</li>}
    </ul>
  );
}

/** Mais do que isto passa de uma tela de celular */
const CROWD_LIMIT = 36;
const byNumber = (a: BibPiece, b: BibPiece) => (Number(a.number) || 0) - (Number(b.number) || 0);

interface StartBoardProps {
  venue: RaceVenue | null;
  people: BibPiece[];
  label: string;
  races?: StartRace[];
  /** Quem espera, na calçada */
  children?: ReactNode;
}

/** Quem larga junto, em ordem de número. Sem número vem primeiro: é o que falta resolver. */
export function StartBoard({ venue, people, label, races, children }: StartBoardProps) {
  const [showsAll, setShowsAll] = useState(false);
  const crowd = people.filter(({ name }) => name).sort(byNumber);
  const shown = crowd.filter(({ tone }, index) => showsAll || index < CROWD_LIMIT || tone === 'selected');
  // Quem é arrastado pode cair em qualquer ponto do chão, e não só no recorte
  const slot = people.find(({ name }) => !name)?.drag;
  const { setNodeRef, isOver } = useDroppable({ id: `chao:${label}`, data: slot, disabled: !slot });
  return (
    <div ref={setNodeRef} className={`board board-track ${isOver ? 'is-over' : ''}`}>
      {children}
      {people.length > 0 && (
        <StartScene venue={venue} races={races}>
          <ol className="start-crowd" aria-label={label}>
            {[...shown, ...people.filter(({ name }) => !name)].map((person, index) => <li key={index}><Bib {...person} /></li>)}
          </ol>
          {shown.length < crowd.length && (
            <button type="button" className="board-more start-more" onClick={() => setShowsAll(true)}>{t`Mostrar todos (${crowd.length})`}</button>
          )}
        </StartScene>
      )}
    </div>
  );
}

const WAVES = [t('Onda 1'), t('Onda 2'), t('Onda 3')];
/** Gente sem nome: mulher e homem, um de cada vez, cada um de uma sede */
const createCrowd = (count: number, first = 0): BibPiece[] =>
  Array.from({ length: count }, (_, index) => ({ name: t('Atleta'), number: String(first + index + 1).padStart(3, '0'), color: first + index, isWoman: index % 2 === 0 }));

interface StartPreviewProps {
  venue: RaceVenue | null;
  isInWaves?: boolean;
  /** As provas que largam juntas, com esta */
  races?: StartRace[];
}

/** A largada sem nomes, nas perguntas: todos juntos ou uma onda atrás da outra */
export function StartPreview({ venue, isInWaves, races = [] }: StartPreviewProps) {
  const crowd = createCrowd(14).map((person, index): BibPiece => {
    const race = index % Math.max(1, races.length);
    return { ...person, race, isWoman: races[race]?.isWoman ?? person.isWoman };
  });
  return (
    <div className="board board-track" role="img" aria-label={isInWaves ? t('Largada em ondas') : t('Todos largam juntos')}>
      <StartScene venue={venue} races={races}>
        {isInWaves ? WAVES.map((wave, row) => (
          <div key={wave} className="start-wave"><span>{wave}</span><SmallCrowd people={createCrowd(5, row * 5)} /></div>
        )) : <SmallCrowd people={crowd} />}
      </StartScene>
    </div>
  );
}

/** Três linhas no celular mais estreito */
const PREVIEW_LIMIT = 18;
/** Quantas pessoas cabem em uma onda, para escolher o tamanho dela */
export const WavePreview = ({ venue, size }: { venue: RaceVenue | null; size: number }) => (
  <div className="board board-track" role="img" aria-label={t`Largada com ${size} ${size === 1 ? bit`pessoa` : bit`pessoas`}`}>
    <StartScene venue={venue} hasCourse={false}><SmallCrowd people={createCrowd(size)} limit={PREVIEW_LIMIT} /></StartScene>
  </div>
);

interface StartMiniProps {
  venue: RaceVenue | null;
  number?: string;
  isWoman?: boolean;
}

/** A pessoa na linha, com o número dela no peito e a turma dos dois lados */
export const StartMini = ({ venue, number, isWoman }: StartMiniProps) => {
  const [a, b, c, d] = [0, 1, 2, 3].map(color => <span key={color} style={paint(color + 1)}><Figure pose="stand" isWoman={color % 2 === 1} /></span>);
  return (
    <div className="board board-track" role="img" aria-label={number ? t`Largada, com o número ${number}` : t('Largada')}>
      <StartScene venue={venue}>
        <div className="start-you">{a}{b}<Bib name={t('Atleta')} number={number} isWoman={isWoman} />{c}{d}</div>
      </StartScene>
    </div>
  );
};
