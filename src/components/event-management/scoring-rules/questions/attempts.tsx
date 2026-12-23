import { ChoiceList } from '@/components/ui/choice-list';
import { Stepper } from '@/components/ui/stepper';
import { AttemptsPreview, type MarkPlace } from '@/components/venue/MarksVenue';
import { MATERIALS as M } from '@/components/venue/materials';
import { isWomenOnly } from '@/lib/gender';
import type { Venue } from '@/lib/venues';
import { NumberField } from './NumberField';
import type { GetQuestions } from './question';

/** Uma bolinha por tentativa, e as a mais em laranja */
const ExtraArt = ({ base, extra }: { base: number; extra: number }) => {
  const step = Math.min(15, 86 / (base + 2));
  return (
    <svg viewBox="0 0 108 18" className="h-[18px] w-[108px] shrink-0" aria-hidden>
      {Array.from({ length: base + extra }, (_, index) => {
        const isExtra = index >= base;
        return <circle key={index} cx={8 + index * step + (isExtra ? 6 : 0)} cy="9" r={Math.min(5.5, step / 2 - 0.8)} fill={isExtra ? M.focus : M.deep} stroke={isExtra ? M.ink : 'none'} strokeWidth="1.500" />;
      })}
    </svg>
  );
};

/** Como a modalidade chama cada tentativa */
const getAttemptWord = (venue: Venue | null) =>
  !venue ? 'tentativas' : venue === 'shot' ? 'arremessos' : ['sand', 'triple', 'bar', 'pole'].includes(venue) ? 'saltos' : 'lançamentos';

export const getAttemptQuestions: GetQuestions = ({ form, values, set, venue, rules }) => {
  const word = getAttemptWord(venue);
  return [
    {
      id: 'attempts',
      title: word === 'tentativas' ? 'Quantas tentativas cada pessoa tem?' : `Quantos ${word} cada pessoa tem?`,
      hint: 'O sistema guarda todos e mostra o melhor.',
      fields: [],
      content: (
        <>
          <AttemptsPreview place={venue as MarkPlace | null} attempts={values.attempts} isWoman={isWomenOnly(rules.modality.categoria)} />
          <Stepper label="Tentativas" unit={word} min={1} max={6} value={values.attempts} onChange={attempts => set('attempts', attempts)} />
        </>
      ),
      answer: { label: word[0].toUpperCase() + word.slice(1), value: values.attempts },
    },
    {
      id: 'extras',
      title: `Os melhores têm ${word} a mais?`,
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList
          label="A mais para os melhores"
          choices={[0, 1, 2, 3].map(extra => ({ value: String(extra), label: extra ? `Sim, mais ${extra}` : 'Não', art: <ExtraArt base={values.attempts} extra={extra} /> }))}
          value={String(values.extraAttempts)}
          onPick={value => answer(() => set('extraAttempts', Number(value)))}
        />
      ),
      answer: { label: 'A mais para os melhores', value: values.extraAttempts || 'Não' },
    },
    {
      id: 'maxDistance',
      title: 'Qual é a maior medida possível?',
      hint: 'Em metros. Se o juiz esquecer a vírgula e passar disso, o sistema avisa.',
      fields: ['maxDistance'],
      focus: 'maxDistance',
      hideLabels: true,
      skip: true,
      content: <NumberField form={form} name="maxDistance" label="Maior medida" />,
      answer: { label: 'Maior medida possível', value: `${values.maxDistance} m` },
    },
  ];
};
