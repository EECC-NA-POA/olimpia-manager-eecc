import { CourtBoard, type CourtBoardProps } from './CourtBoard';

/** A mesma quadra em 100 px, para o atleta se achar: o lado dele com `tone: 'you'` */
export const CourtMini = (props: Pick<CourtBoardProps, 'venue' | 'sides' | 'label'>) => <CourtBoard {...props} className="is-mini" />;
