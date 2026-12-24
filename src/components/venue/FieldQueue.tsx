import { useId, type ReactNode } from 'react';
import '@/styles/boards/fieldQueue.css';
import type { Lane } from './LaneBoard';
import { MATERIALS as M } from './materials';
import { isJump, type MarkPlace } from './MarksVenue';
import { Figure, paint, Spot } from './Piece';
import { ThrowField, THROWS, WIDTH } from './ThrowField';
import { t } from '@/i18n/t';

const SCENE = 74;

const Sand = ({ height }: { height: number }) => (
  <>
    <rect x="2" y="2" width={WIDTH - 4} height={height} rx="6" fill={M.sand} stroke="#F8F1DD" strokeWidth="3" />
    <g fill="none" stroke={M.sandDark} strokeWidth="1.300" opacity=".75">
      {Array.from({ length: Math.floor(height / 13) }, (_, index) => <path key={index} d={`M12 ${11 + index * 13}q38 ${index % 2 ? 4 : -4} 76 0t76 0t76 0t76 0`} />)}
    </g>
    {[[92, 0.34], [164, 0.66], [238, 0.42]].map(([x, part]) => (
      <g key={x} fill={M.footprint}>
        {[-4.5, 4.5].map(side => <g key={side}><ellipse cx={x + side} cy={height * part} rx="3.300" ry="4.600" /><circle cx={x + side} cy={height * part + 6.5} r="2.300" /></g>)}
      </g>
    ))}
  </>
);
const TakeOff = ({ y }: { y: number }) => (
  <><rect y={y} width={WIDTH} height="9" fill={M.line} /><path d={`M0 ${y}H${WIDTH}`} stroke={M.ink} strokeWidth="1.600" /></>
);

/** O que a fila tem pela frente: a areia, a barra ou o campo */
const SCENES: Record<'sand' | 'triple' | 'bar', ReactNode> = {
  sand: <><rect width={WIDTH} height={SCENE} fill={M.track} /><Sand height={58} /><TakeOff y={65} /></>,
  triple: (
    <>
      <rect width={WIDTH} height={SCENE} fill={M.track} />
      <Sand height={36} />
      <ellipse cx="156" cy="57" rx="3.500" ry="6" fill={M.line} /><ellipse cx="172" cy="49" rx="3.500" ry="6" fill={M.line} />
      <TakeOff y={65} />
    </>
  ),
  bar: (
    <>
      <rect width={WIDTH} height={SCENE} fill={M.deck} />
      <path d="M0 52q20-14 44-4 14-16 42-6 26-14 50 0 22-12 48-2 24-12 46 0 26-12 48 2 22-10 50-2V70H0Z" fill="#A9CDB4" />
      <rect y="60" width={WIDTH} height="14" fill={M.track} /><path d={`M0 60H${WIDTH}`} stroke={M.line} strokeWidth="2.500" />
      <rect x="78" y="45" width="172" height="24" rx="5" fill="#073B60" /><rect x="78" y="42" width="172" height="24" rx="5" fill={M.mat} />
      <path d="M78 50H250" stroke="#fff" strokeWidth="2" opacity=".55" />
      <path d="M88 5V69M240 5V69" stroke={M.deep} strokeWidth="7" strokeLinecap="round" />
      <path d="M85 21H243" stroke={M.ink} strokeWidth="10" /><path d="M87 21H241" stroke="#fff" strokeWidth="6" /><path d="M87 21H241" stroke={M.red} strokeWidth="6" strokeDasharray="22 22" />
    </>
  ),
};

const Scene = ({ place }: { place: MarkPlace }) => {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox={`0 0 ${WIDTH} ${SCENE}`} className="fieldqueue-scene" aria-hidden>
      {place === 'sand' || place === 'triple' ? SCENES[place]
        : place === 'bar' || place === 'pole' ? SCENES.bar
        : <ThrowField id={id} place={place} scale={THROWS[place].scale} y={SCENE / 2} height={SCENE} b={place === 'sector' || place === 'ball' ? 27 : 32} />}
    </svg>
  );
};

/** A grama ou o corredor em que a fila espera */
export const getQueueSurface = (place: MarkPlace) => isJump(place) ? 'runway' : 'infield';
/** O primeiro da fila já corre para o salto ou arma o lançamento */
const getFirstPose = (place: MarkPlace) => isJump(place) ? 'run' : 'throw';

interface FieldQueueProps {
  place: MarkPlace;
  lanes: Lane[];
  label: string;
  /** O que fica na beira, em cima: quem ainda não tem vez */
  children?: ReactNode;
}

/** A ordem de chamada: uma fila só, de frente para o lugar da prova */
export const FieldQueue = ({ place, lanes, label, children }: FieldQueueProps) => (
  <div className={`board board-${getQueueSurface(place)}`}>
    {children}
    {lanes.length > 0 && (
      <div className="fieldqueue">
        <Scene place={place} />
        <ol className="board-lanes" aria-label={label}>
          {lanes.map(({ number, ...person }, index) => (
            <li key={number} className="board-lane">
              <Spot
                {...person}
                figure={<Figure pose={person.result ? 'win' : index === 0 ? getFirstPose(place) : 'stand'} isWoman={person.isWoman} />}
                hole={<Figure pose="stand" isHole />}
              >
                <span className="board-number"><span className="sr-only">{t('Vez')} </span>{number}</span>
              </Spot>
            </li>
          ))}
        </ol>
      </div>
    )}
  </div>
);

/** A fila sem nomes, com quantas pessoas vão de cada vez */
export const QueuePreview = ({ place, size }: { place: MarkPlace; size: number }) => (
  <div className={`board board-${getQueueSurface(place)}`} role="img" aria-label={t`Fila de ${size}`}>
    <div className="fieldqueue" aria-hidden>
      <Scene place={place} />
      <div className="fieldqueue-people">
        {Array.from({ length: size }, (_, index) => (
          <span key={index} style={paint(index)}><Figure pose={index === 0 ? getFirstPose(place) : 'stand'} isWoman={index % 2 === 0} /></span>
        ))}
      </div>
    </div>
  </div>
);

interface QueueMiniProps {
  place: MarkPlace;
  /** Quantas pessoas estão na mesma fila */
  count: number;
  you: number;
  isWoman?: boolean;
}

/** Para o atleta: a fila dele, com a vez dele aberta */
export const QueueMini = ({ place, count, you, isWoman }: QueueMiniProps) => (
  <div className={`board board-${getQueueSurface(place)} is-mini`} role="img" aria-label={t`Vez ${you} de ${count}`}>
    <div className="fieldqueue" aria-hidden>
      <Scene place={place} />
      <div className="fieldqueue-row" style={paint(3)}>
        {Array.from({ length: count }, (_, index) => index + 1 === you
          ? <span key={index} className="is-you"><Figure pose="stand" isWoman={isWoman} /><span className="board-plate">{t`Vez ${you}`}</span></span>
          : <span key={index}><Figure pose="stand" isWoman={index % 2 === 0} isHole /></span>)}
      </div>
    </div>
  </div>
);
