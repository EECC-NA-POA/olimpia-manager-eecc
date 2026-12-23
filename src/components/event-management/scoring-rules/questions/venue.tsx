import { ChoiceGrid } from '@/components/ui/choice-list';
import { VenueMini } from '@/components/venue/VenueMini';
import { getRulesKind, type TemplateKind } from '@/lib/scoringTemplates';
import { suggestCriteria } from '@/lib/templates/criteria';
import { normalizeText } from '@/lib/text';
import { guessVenue, type Venue, VENUES } from '@/lib/venues';
import type { Question, SetupContext } from './question';

const TEXTS: Record<TemplateKind, { title: string; label: string }> = {
  race: { title: 'Onde é a prova?', label: 'Lugar' },
  attempts: { title: 'Qual é a prova?', label: 'Prova' },
  rounds: { title: 'Qual é a prova?', label: 'Prova' },
  criteria: { title: 'O que os jurados vão ver?', label: 'Os jurados veem' },
  games: { title: 'Que jogo é?', label: 'Jogo' },
};
const OTHER = 'other';

/** O desenho sai daqui. Só pergunta quando o nome da modalidade não diz, e na revisão dá para trocar. */
export function getVenueQuestion({ values: { kind, venue }, set, rules }: SetupContext): Question {
  const { title, label } = TEXTS[kind ?? 'race'];
  const options = kind ? VENUES[kind] : [];
  const pick = (picked: Venue | null) => {
    set('venue', picked);
    // Dança e poesia são avaliadas por coisas diferentes. Em regra já gravada, vale o que a organização marcou.
    if (kind === 'criteria' && getRulesKind(rules.fields) !== kind) set('criteria', suggestCriteria(normalizeText(rules.modality.nome), picked));
  };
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
        onPick={value => answer(() => pick(value === OTHER ? null : value))}
      />
    ),
    answer: kind ? { label, value: options.find(option => option.venue === venue)?.label ?? 'Outro' } : undefined,
  };
}
