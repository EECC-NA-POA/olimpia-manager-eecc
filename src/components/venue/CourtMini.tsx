import { CourtBoard, type CourtBoardProps } from './CourtBoard';

/** Letras de um nome que cabe em uma linha da placa pequena. Os maiores vão em duas, menores. */
export const ONE_LINE = 13;

/** A mesma quadra em 100 px, para o atleta se achar: o lado dele com `tone: 'you'` */
export const CourtMini = (props: Pick<CourtBoardProps, 'venue' | 'sides' | 'label'>) => (
  <CourtBoard {...props} className={`is-mini ${props.sides.some(side => side?.name && side.name.length > ONE_LINE) ? 'has-two-lines' : ''}`} />
);
