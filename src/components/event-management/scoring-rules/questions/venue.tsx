import { ChoiceGrid } from '@/components/ui/choice-list';
import { VenueMini } from '@/components/venue/VenueMini';
import { getRulesKind, type TemplateKind } from '@/lib/scoringTemplates';
import { toSentence } from '@/lib/planText';
import { isSport, SPORTS } from '@/lib/sports';
import { getMaxDistance } from '@/lib/templates/attempts';
import { suggestCriteria } from '@/lib/templates/criteria';
import { BARS } from '@/lib/templates/height';
import { suggestRounds } from '@/lib/templates/rounds';
import { normalizeText } from '@/lib/text';
import { cn } from '@/lib/utils';
import { guessVenue, type HeightVenue, type RoundVenue, type Venue, VENUES } from '@/lib/venues';
import { GameGrid } from './GameGrid';
import type { Question, SetupContext } from './question';
import { t } from '@/i18n/t';

const TEXTS: Record<TemplateKind, { title: string; label: string }> = {
  race: { title: t('Onde é a prova?'), label: t('Lugar') },
  attempts: { title: t('O que a pessoa faz?'), label: t('O que a pessoa faz') },
  height: { title: t('O que a pessoa faz?'), label: t('O que a pessoa faz') },
  rounds: { title: t('Qual é a prova?'), label: t('Prova') },
  criteria: { title: t('O que os jurados vão ver?'), label: t('Os jurados veem') },
  games: { title: t('Que jogo é?'), label: t('Jogo') },
  chess: { title: t('Que jogo é?'), label: t('Jogo') },
};
const OTHER = 'other';
/** A coluna tem a largura da maior palavra: com a letra grande do celular, as três viram duas e nada parte no meio */
const DENSE_GRID = 'grid-cols-[repeat(2,minmax(min-content,1fr))] tracking-tight [&_button>span]:px-1 [&_button>span>span]:leading-tight min-[350px]:grid-cols-[repeat(auto-fill,minmax(max(5.75rem,(100%-1.1rem)/3),1fr))]';

/** O desenho sai daqui. Só pergunta quando o nome da modalidade não diz, e na revisão dá para trocar. */
export function getVenueQuestion({ form, values: { kind, venue }, set, rules }: SetupContext): Question {
  const { title, label } = TEXTS[kind ?? 'race'];
  // Os dos jurados são oito: três por linha cabem sem rolar, com o desenho inteiro
  const isDense = kind === 'criteria';
  // Xadrez e dama têm o próprio jeito de ganhar: nos jogos, só aparecem em regra antiga
  const options = kind ? VENUES[kind].filter(option => kind !== 'games' || option.venue !== 'chess' || venue === 'chess') : [];
  /** "Outro" também é resposta: continua marcado para quem volta a esta pergunta */
  const isOther = !venue && (!!form.formState.touchedFields.venue || getRulesKind(rules.fields) === kind);
  const pick = (next: Venue | null) => {
    form.setValue('venue', venue, { shouldTouch: true });
    if (next === venue) return;
    set('venue', next);
    // Cada prova tem os seus números mais comuns: a maior medida, a barra, as séries e as flechas
    if (kind === 'attempts') set('maxDistance', getMaxDistance(next));
    if (kind === 'height') {
      const { barStart, barStep } = BARS[next as HeightVenue];
      set('barStart', barStart);
      set('barStep', barStep);
    }
    if (kind === 'rounds') Object.entries(suggestRounds(next as RoundVenue | null)).forEach(([name, value]) => set(name as 'rounds', value as number));
    // Cada jogo começa pelo formato mais comum dele
    if (kind === 'games') set('gameFormat', {});
    // Dança e poesia são avaliadas por coisas diferentes. Em regra já gravada, vale o que a organização marcou.
    if (kind === 'criteria' && getRulesKind(rules.fields) !== kind) set('criteria', suggestCriteria(normalizeText(rules.modality.nome), next));
  };
  return {
    id: 'venue',
    follows: ['kind'],
    skip: !kind || guessVenue(rules.modality.nome, kind) !== null,
    title,
    fields: [],
    isChoice: true,
    content: answer => kind === 'games' ? <GameGrid options={options} venue={venue ?? (isOther ? OTHER : null)} onPick={value => answer(() => pick(value))} /> : (
      <ChoiceGrid<Venue | typeof OTHER>
        isDense={isDense}
        className={isDense ? DENSE_GRID : undefined}
        label={label}
        value={venue ?? (isOther ? OTHER : null)}
        choices={[
          ...options.map(option => ({ value: option.venue, label: option.label, art: <VenueMini venue={option.venue} isWide className={cn('h-auto w-full rounded-none', isDense ? 'aspect-[4/3]' : 'aspect-[5/2]')} /> })),
          // Mais alto é sempre uma barra
          ...(kind === 'height' ? [] : [{ value: OTHER, label: t('Outro') } as const]),
        ]}
        onPick={value => answer(() => pick(value === OTHER ? null : value))}
      />
    ),
    answer: kind ? { label: (kind === 'games' && isSport(venue) && toSentence(SPORTS[venue].match?.one ?? '')) || label, value: options.find(option => option.venue === venue)?.label ?? t('Outro') } : undefined,
  };
}
