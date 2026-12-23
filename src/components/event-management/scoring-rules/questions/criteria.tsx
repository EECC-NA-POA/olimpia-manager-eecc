import { ChoiceList, ToggleList } from '@/components/ui/choice-list';
import { MATERIALS as M } from '@/components/venue/materials';
import { getCriteriaOptions } from '@/lib/templates/criteria';
import { normalizeText } from '@/lib/text';
import { CriteriaQuestion } from './CriteriaQuestion';
import type { GetQuestions } from './question';

/** A faixa de notas dentro da régua inteira */
const ScaleArt = ({ from, to, max }: { from: number; to: number; max: number }) => (
  <svg viewBox="0 0 64 14" className="h-3.5 w-16 shrink-0" aria-hidden>
    <rect y="2" width="64" height="10" rx="2" fill="#D9DEE5" /><rect x={from / max * 64} y="2" width={(to - from) / max * 64} height="10" rx="2" fill={M.deep} />
  </svg>
);

const SCALES = [
  { value: '0-10', label: 'De 0 a 10', art: <ScaleArt from={0} to={10} max={10} /> },
  { value: '5-10', label: 'De 5 a 10', hint: 'Mais leve para crianças', art: <ScaleArt from={5} to={10} max={10} /> },
  { value: '0-5', label: 'De 0 a 5', art: <ScaleArt from={0} to={5} max={10} /> },
  { value: '0-100', label: 'De 0 a 100', art: <ScaleArt from={0} to={100} max={100} /> },
];

export const getCriteriaQuestions: GetQuestions = ({ form, values, set, rules }) => {
  const { criteria } = values;
  const doubled = criteria.filter(({ weight }) => weight > 1).map(({ label }) => label);
  const total = criteria.reduce((sum, { weight }) => sum + weight, 0);
  return [
    {
      id: 'criteria',
      title: 'O que os jurados avaliam?',
      hint: 'Cada item marcado recebe uma nota.',
      fields: ['criteria', 'newCriterion'],
      content: <CriteriaQuestion form={form} suggestions={getCriteriaOptions(normalizeText(rules.modality.nome))} />,
      answer: { label: 'Os jurados avaliam', value: criteria.map(({ label }) => label).join(', ') },
    },
    {
      id: 'weights',
      follows: ['criteria'],
      skip: criteria.length < 2,
      title: 'Algum vale o dobro?',
      hint: 'Se todos valem igual, toque em Continuar.',
      fields: [],
      content: (
        <ToggleList
          label="Vale o dobro"
          options={criteria.map(({ label, weight }) => ({ value: label, label, share: total ? weight / total : 0 }))}
          selected={doubled}
          onToggle={(label, isOn) => set('criteria', criteria.map(item => item.label === label ? { ...item, weight: isOn ? 2 : 1 } : item))}
        />
      ),
      answer: criteria.length > 1 ? { label: 'Vale o dobro', value: doubled.join(', ') || 'Nenhum' } : undefined,
    },
    {
      id: 'scale',
      title: 'De quanto a quanto vai a nota?',
      fields: [],
      isChoice: true,
      content: answer => <ChoiceList label="Nota" choices={SCALES} value={values.scale} onPick={value => answer(() => set('scale', value))} />,
      answer: { label: 'Nota', value: `De ${values.scale.replace('-', ' a ')}` },
    },
  ];
};
