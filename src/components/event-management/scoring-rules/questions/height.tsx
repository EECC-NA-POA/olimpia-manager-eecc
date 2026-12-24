import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { Stepper } from '@/components/ui/stepper';
import { BarPreview } from '@/components/venue/BarVenue';
import { MATERIALS as M } from '@/components/venue/materials';
import { isWomenOnly } from '@/lib/gender';
import { formatBar } from '@/lib/heights';
import { BARS } from '@/lib/templates/height';
import type { HeightVenue } from '@/lib/venues';
import type { GetQuestions } from './question';
import { t } from '@/i18n/t';

/** Quatro alturas seguidas: a distância entre elas é a resposta */
const StepArt = ({ step }: { step: number }) => {
  const gap = 4 + step * 0.75;
  return (
    <svg viewBox="0 0 64 48" className="h-12 w-16 shrink-0" aria-hidden>
      <path d="M8 3V46M56 3V46" stroke={M.deep} strokeWidth="4" strokeLinecap="round" />
      {[0, 1, 2, 3].map(index => (
        <rect key={index} x="9" y={41 - index * gap} width="46" height="3" rx="1.500" fill={index ? M.deep : M.focus} />
      ))}
    </svg>
  );
};

export const getHeightQuestions: GetQuestions = ({ values, set, venue, rules }) => {
  const { min, max, steps } = BARS[(venue as HeightVenue | null) ?? 'bar'];
  const { barStart, barStep } = values;
  const listHeights = (step: number) => [0, 1, 2, 3].map(index => formatBar(barStart + index * step).replace(' m', '')).join('   ');
  return [
    {
      id: 'barStart',
      title: t('Em que altura a barra começa?'),
      hint: t('Quem quiser pode entrar só em uma altura maior.'),
      fields: [],
      content: (
        <>
          <BarPreview place={venue as HeightVenue | null} bar={barStart} isWoman={isWomenOnly(rules.modality.categoria)} />
          <Stepper label={t('Altura da barra')} min={min} max={max} step={venue === 'pole' ? 10 : 5} value={barStart} onChange={value => set('barStart', value)} format={formatBar} />
        </>
      ),
      answer: { label: t('A barra começa em'), value: formatBar(barStart) },
    },
    {
      id: 'barStep',
      title: t('De quanto em quanto ela sobe?'),
      hint: t('O juiz ainda pode acertar a altura na hora.'),
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList
          label={t('De quanto em quanto a barra sobe')}
          choices={steps.map((step): Choice<string> => ({ value: String(step), label: t`${step} cm`, hint: listHeights(step), art: <StepArt step={step} /> }))}
          value={String(barStep)}
          onPick={value => answer(() => set('barStep', Number(value)))}
        />
      ),
      answer: { label: t('E sobe de'), value: t`${barStep} em ${barStep} cm` },
    },
  ];
};
