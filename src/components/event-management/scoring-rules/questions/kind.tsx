import { useState } from 'react';
import { type Choice, ChoiceGrid, ChoiceList } from '@/components/ui/choice-list';
import { VenueMini } from '@/components/venue/VenueMini';
import type { TemplateKind } from '@/lib/scoringTemplates';
import { isSport, SPORTS } from '@/lib/sports';
import type { Venue } from '@/lib/venues';
import { t } from '@/i18n/t';

type KindChoice = Choice<TemplateKind | 'custom'> & { venue?: Venue };

const KINDS: KindChoice[] = [
  { value: 'race', label: t('Menor tempo'), hint: t('Corrida, natação'), venue: 'track' },
  { value: 'attempts', label: t('Mais longe'), hint: t('Salto, dardo, peso'), venue: 'sand' },
  { value: 'height', label: t('Mais alto'), hint: t('Salto em altura, com vara'), venue: 'bar' },
  { value: 'rounds', label: t('Mais pontos em séries'), hint: t('Arco, boliche'), venue: 'target' },
  { value: 'criteria', label: t('Melhor nota'), hint: t('Poesia, dança'), venue: 'mic' },
  { value: 'games', label: t('Mais jogos ganhos'), hint: t('Vôlei, futsal, tênis de mesa'), venue: 'volley' },
  { value: 'chess', label: t('Mais pontos nas partidas'), hint: t('Xadrez, dama'), venue: 'chess' },
  { value: 'custom', label: t('De outro jeito'), hint: t('Montar a ficha campo por campo') },
];

/** No tatame é luta, e no cabo de guerra é disputa */
function getKind(kind: TemplateKind | null, venue: Venue | null) {
  const found = KINDS.find(({ value }) => value === kind);
  const match = kind === 'games' && isSport(venue) ? SPORTS[venue].match : undefined;
  return found && match ? { ...found, label: t`Mais ${match.many} ganhas`, hint: undefined } : found;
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
        label={t('Quem ganha')}
        value={kind}
        choices={KINDS.map(({ venue: example, ...choice }) => ({ ...choice, art: example && <VenueMini venue={example} isWide className="h-10 w-full rounded-none" /> }))}
        onPick={value => value === 'custom' ? onCustom() : onPick(value)}
      />
    );
  }
  const current = getKind(kind, venue)!;
  return (
    <ChoiceList<TemplateKind | 'others'>
      label={t('Quem ganha')}
      value={kind}
      choices={[
        { value: kind!, label: current.label, hint: current.hint, art: <VenueMini venue={venue ?? current.venue!} /> },
        { value: 'others', label: t('É de outro jeito'), hint: t('Ver as outras opções') },
      ]}
      onPick={value => value === 'others' ? setShowsAll(true) : onPick(value)}
    />
  );
}
