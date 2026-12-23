import { trimMiddle } from '@/lib/names';
import { CourtBoard, type CourtBoardProps } from './CourtBoard';

/** Letras que cabem em uma linha da placa pequena. Um nome maior vai em duas, menores, e só perde o meio. */
export const ONE_LINE = 13;

/** A mesma quadra em 100 px, para o atleta se achar: o lado dele com `tone: 'you'` */
export function CourtMini({ sides, ...props }: Pick<CourtBoardProps, 'venue' | 'sides' | 'label'>) {
  const hasTwoLines = sides.some(side => side?.name && side.name.length > ONE_LINE);
  const [left, right] = sides.map(side => side && { ...side, name: side.name && trimMiddle(side.name, 28) });
  return <CourtBoard {...props} sides={[left, right]} className={`is-mini ${hasTwoLines ? 'has-two-lines' : ''}`} />;
}
