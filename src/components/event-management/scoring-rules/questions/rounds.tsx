import { Stepper } from '@/components/ui/stepper';
import { SeriesSheet } from '@/components/venue/SeriesSheet';
import { getRoundMax } from '@/lib/templates/rounds';
import type { RoundVenue } from '@/lib/venues';
import { NumberField } from './NumberField';
import type { GetQuestions } from './question';

export const getRoundQuestions: GetQuestions = ({ form, values, set, rules, venue }) => {
  const word = /arco/i.test(rules.modality.nome) ? 'flechas' : /tiro/i.test(rules.modality.nome) ? 'tiros' : 'jogadas';
  const total = `Soma até ${(getRoundMax(values) * values.rounds).toLocaleString('pt-BR')} pontos`;
  const sheet = (
    <div className="space-y-1.5">
      <SeriesSheet venue={venue as RoundVenue | null} rounds={values.rounds} shots={values.shots} />
      <p className="text-sm text-gray-700">{total}</p>
    </div>
  );
  return [
    {
      id: 'rounds',
      title: 'Quantas séries cada pessoa faz?',
      fields: [],
      content: <>{sheet}<Stepper label="Séries" unit="séries" min={1} max={12} value={values.rounds} onChange={rounds => set('rounds', rounds)} /></>,
      answer: { label: 'Séries', value: values.rounds },
    },
    {
      id: 'shots',
      title: `Quant${word === 'tiros' ? 'o' : 'a'}s ${word} em cada série?`,
      fields: [],
      content: <>{sheet}<Stepper label="Por série" unit={word} min={1} max={12} value={values.shots} onChange={shots => set('shots', shots)} /></>,
      answer: { label: `${word[0].toUpperCase()}${word.slice(1)} por série`, value: values.shots },
    },
    {
      id: 'shotValue',
      title: 'Quanto vale cada uma, no máximo?',
      fields: ['shotValue'],
      focus: 'shotValue',
      hideLabels: true,
      skip: true,
      content: <NumberField form={form} name="shotValue" label="Valor máximo" />,
      answer: { label: 'Cada uma vale até', value: `${values.shotValue}. ${total}.` },
    },
  ];
};
