import { ChoiceList, ToggleList } from '@/components/ui/choice-list';
import { Stepper } from '@/components/ui/stepper';
import { MATERIALS as M } from '@/components/venue/materials';
import { StagePanel } from '@/components/venue/StageScene';
import { canHideNames, getCriteriaOptions, MAX_PANEL } from '@/lib/templates/criteria';
import { normalizeText } from '@/lib/text';
import type { CriteriaVenue } from '@/lib/venues';
import { CriteriaQuestion } from './CriteriaQuestion';
import type { GetQuestions } from './question';
import { t, tSaved } from '@/i18n/t';

/** A faixa de notas dentro da régua inteira */
const ScaleArt = ({ from, to, max }: { from: number; to: number; max: number }) => (
  <svg viewBox="0 0 64 14" className="h-3.5 w-16 shrink-0" aria-hidden>
    <rect y="2" width="64" height="10" rx="2" fill="#D9DEE5" /><rect x={from / max * 64} y="2" width={(to - from) / max * 64} height="10" rx="2" fill={M.deep} />
  </svg>
);

const SCALES = [
  { value: '0-10', label: t('De 0 a 10'), art: <ScaleArt from={0} to={10} max={10} /> },
  { value: '5-10', label: t('De 5 a 10'), hint: t('Mais leve para crianças'), art: <ScaleArt from={5} to={10} max={10} /> },
  { value: '0-5', label: t('De 0 a 5'), art: <ScaleArt from={0} to={5} max={10} /> },
];
/** Não cabe em teclas: só para quem já usava */
const OLD_SCALE = { value: '0-100', label: t('De 0 a 100'), art: <ScaleArt from={0} to={100} max={100} /> };

export const getCriteriaQuestions: GetQuestions = ({ form, values, set, venue, rules }) => {
  const { criteria, panel, isBlind } = values;
  const doubled = criteria.filter(({ weight }) => weight > 1).map(({ label }) => label);
  const total = criteria.reduce((sum, { weight }) => sum + weight, 0);
  const usesOldScale = rules.fields.some(({ metadados }) => metadados?.parte && metadados.max === 100);
  const [lowest, highest] = values.scale.split('-');
  return [
    {
      id: 'panel',
      follows: ['venue'],
      title: t('Quantos jurados dão nota?'),
      hint: t('A nota da pessoa é a média das notas deles.'),
      fields: [],
      content: (
        <>
          <StagePanel place={venue as CriteriaVenue | null} panel={panel} />
          <Stepper label={t('Quantos jurados')} unit={panel === 1 ? t('jurado') : t('jurados')} min={1} max={MAX_PANEL} value={panel} onChange={value => set('panel', value)} />
        </>
      ),
      answer: { label: t('Quantos jurados'), value: String(panel) },
    },
    {
      id: 'criteria',
      follows: ['venue'],
      title: t('O que os jurados avaliam?'),
      hint: t('Cada item marcado recebe uma nota.'),
      fields: ['criteria', 'newCriterion'],
      content: <CriteriaQuestion key={venue} form={form} suggestions={getCriteriaOptions(normalizeText(rules.modality.nome), venue)} />,
      answer: { label: t('Os jurados avaliam'), value: criteria.map(({ label }) => tSaved(label)).join(', ') },
    },
    {
      id: 'scale',
      title: t('De quanto a quanto vai a nota?'),
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList label={t('Nota')} choices={usesOldScale ? [...SCALES, OLD_SCALE] : SCALES} value={values.scale} onPick={value => answer(() => set('scale', value))} />
      ),
      answer: { label: t('Nota'), value: t`De ${lowest} a ${highest}` },
    },
    {
      id: 'weights',
      skip: true,
      title: t('Algum vale o dobro?'),
      hint: t('Se todos valem igual, toque em Continuar.'),
      fields: [],
      content: (
        <ToggleList
          label={t('Vale o dobro')}
          options={criteria.map(({ label, weight }) => ({ value: label, label: tSaved(label), share: total ? weight / total : 0 }))}
          selected={doubled}
          onToggle={(label, isOn) => set('criteria', criteria.map(item => item.label === label ? { ...item, weight: isOn ? 2 : 1 } : item))}
        />
      ),
      answer: criteria.length > 1 ? { label: t('Vale o dobro'), value: doubled.map(tSaved).join(', ') || t('Nenhum') } : undefined,
    },
    {
      id: 'names',
      skip: true,
      title: t('O jurado vê o nome?'),
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList<'no' | 'yes'>
          label={t('O jurado vê o nome')}
          value={isBlind ? 'no' : 'yes'}
          choices={[
            { value: 'no', label: t('Não, só o número do trabalho'), hint: t('A organização dá um número para cada trabalho, e ele vai sem o nome.') },
            { value: 'yes', label: t('Sim, o jurado vê o nome') },
          ]}
          onPick={value => answer(() => set('isBlind', value === 'no'))}
        />
      ),
      answer: canHideNames(values, venue) ? { label: t('O jurado vê o nome'), value: isBlind ? t('Não, só o número do trabalho') : t('Sim') } : undefined,
    },
  ];
};
