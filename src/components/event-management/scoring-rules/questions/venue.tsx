import { ChoiceGrid } from '@/components/ui/choice-list';
import { VenueMini } from '@/components/venue/VenueMini';
import type { TemplateKind } from '@/lib/scoringTemplates';
import { guessVenue, type Venue, VENUES } from '@/lib/venues';
import type { Question, SetupContext } from './question';

const TEXTS: Record<TemplateKind, { title: string; label: string }> = {
  race: { title: 'Onde é a prova?', label: 'Lugar' },
  attempts: { title: 'Qual é a prova?', label: 'Prova' },
  rounds: { title: 'Qual é a prova?', label: 'Prova' },
  criteria: { title: 'Como é a apresentação?', label: 'Apresentação' },
  games: { title: 'Que jogo é?', label: 'Jogo' },
  chess: { title: 'Que jogo é?', label: 'Jogo' },
};
const OTHER = 'other';

/** O desenho sai daqui. Só pergunta quando o nome da modalidade não diz, e na revisão dá para trocar. */
export function getVenueQuestion({ values: { kind, venue }, set, rules }: SetupContext): Question {
  const { title, label } = TEXTS[kind ?? 'race'];
  // Xadrez e dama têm o próprio jeito de ganhar: nos jogos, só aparecem em regra antiga
  const options = kind ? VENUES[kind].filter(option => kind !== 'games' || option.venue !== 'chess' || venue === 'chess') : [];
  return {
    id: 'venue',
    follows: ['kind'],
    skip: !kind || guessVenue(rules.modality.nome, kind) !== null,
    title,
    fields: [],
    isChoice: true,
    content: answer => (
      <ChoiceGrid<Venue | typeof OTHER>
        label={label}
        value={venue}
        choices={[
          ...options.map(option => ({ value: option.venue, label: option.label, art: <VenueMini venue={option.venue} isWide className="h-14 w-full rounded-none" /> })),
          { value: OTHER, label: 'Outro' },
        ]}
        onPick={value => answer(() => set('venue', value === OTHER ? null : value))}
      />
    ),
    answer: kind ? { label, value: options.find(option => option.venue === venue)?.label ?? 'Outro' } : undefined,
  };
}
