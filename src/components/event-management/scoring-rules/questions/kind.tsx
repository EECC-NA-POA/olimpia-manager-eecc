import { useState } from 'react';
import { type Choice, ChoiceGrid, ChoiceList } from '@/components/ui/choice-list';
import { VenueMini } from '@/components/venue/VenueMini';
import type { TemplateKind } from '@/lib/scoringTemplates';
import { isSport, SPORTS } from '@/lib/sports';
import type { Venue } from '@/lib/venues';

type KindChoice = Choice<TemplateKind | 'custom'> & { venue?: Venue };

const KINDS: KindChoice[] = [
  { value: 'race', label: 'Menor tempo', hint: 'Corrida, natação', venue: 'track' },
  { value: 'attempts', label: 'Mais longe', hint: 'Salto, dardo, peso', venue: 'sand' },
  { value: 'height', label: 'Mais alto', hint: 'Salto em altura, com vara', venue: 'bar' },
  { value: 'rounds', label: 'Mais pontos em séries', hint: 'Arco, boliche', venue: 'target' },
  { value: 'criteria', label: 'Melhor nota', hint: 'Poesia, dança', venue: 'mic' },
  { value: 'games', label: 'Mais jogos ganhos', hint: 'Vôlei, futsal, tênis de mesa', venue: 'volley' },
  { value: 'chess', label: 'Mais pontos nas partidas', hint: 'Xadrez, dama', venue: 'chess' },
  { value: 'custom', label: 'De outro jeito', hint: 'Montar a ficha campo por campo' },
];

/** No tatame é luta, e no cabo de guerra é disputa */
function getKind(kind: TemplateKind | null, venue: Venue | null) {
  const found = KINDS.find(({ value }) => value === kind);
  const match = kind === 'games' && isSport(venue) ? SPORTS[venue].match : undefined;
  return found && match ? { ...found, label: `Mais ${match.many} ganhas`, hint: undefined } : found;
}
export const getKindLabel = (kind: TemplateKind | null, venue: Venue | null) => getKind(kind, venue)?.label ?? '';

interface KindQuestionProps {
  kind: TemplateKind | null;
  /** Do nome da modalidade */
  venue: Venue | null;
  onPick: (kind: TemplateKind) => void;
  onCustom: () => void;
}

/** O nome da modalidade quase sempre já diz: a lista toda só abre para quem precisa */
export function KindQuestion({ kind, venue, onPick, onCustom }: KindQuestionProps) {
  const [showsAll, setShowsAll] = useState(!kind);
  if (showsAll) {
    return (
      <ChoiceGrid
        label="Quem ganha"
        value={kind}
        choices={KINDS.map(({ venue: example, ...choice }) => ({ ...choice, art: example && <VenueMini venue={example} isWide className="h-10 w-full rounded-none" /> }))}
        onPick={value => value === 'custom' ? onCustom() : onPick(value)}
      />
    );
  }
  const current = getKind(kind, venue)!;
  return (
    <ChoiceList<TemplateKind | 'others'>
      label="Quem ganha"
      value={kind}
      choices={[
        { value: kind!, label: current.label, hint: current.hint, art: <VenueMini venue={venue ?? current.venue!} /> },
        { value: 'others', label: 'É de outro jeito', hint: 'Ver as outras opções' },
      ]}
      onPick={value => value === 'others' ? setShowsAll(true) : onPick(value)}
    />
  );
}
