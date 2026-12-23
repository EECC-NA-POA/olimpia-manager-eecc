import { ChoiceList, type Choice } from '@/components/ui/choice-list';
import { Stepper } from '@/components/ui/stepper';
import { LanePreview } from '@/components/venue/LaneBoard';
import { MATERIALS as M } from '@/components/venue/materials';
import { VenueMini } from '@/components/venue/VenueMini';
import type { RaceStart } from '@/lib/templates/race';
import type { GetQuestions } from './question';

const getStarts = (isPool: boolean): Choice<RaceStart>[] => [
  { value: 'lanes', label: 'Em raias', hint: 'Cada um na sua', art: <VenueMini venue={isPool ? 'pool' : 'track'} /> },
  { value: 'heats', label: 'Em turmas, sem raias', hint: 'Uma turma de cada vez', art: <VenueMini venue="waves" /> },
  { value: 'single', label: 'Todos juntos', hint: 'Rua, trilha, prova longa', art: <VenueMini venue="road" /> },
];

/** Três baterias e, ao lado, os melhores de cada uma */
const FinalArt = ({ hasFinal }: { hasFinal: boolean }) => (
  <svg viewBox="0 0 64 48" className="h-12 w-16 shrink-0" aria-hidden>
    {[9, 24, 39].map(y => [0, 1, 2, 3].map(column => (
      <circle key={`${y}-${column}`} cx={(hasFinal ? 5 : 17) + column * 9} cy={y} r="3.600" fill={column === 0 ? M.focus : M.deep} stroke={column === 0 ? M.ink : 'none'} />
    )))}
    {hasFinal && (
      <>
        <path d="M41 24H48M45 20.500L48.500 24L45 27.500" fill="none" stroke={M.deep} strokeWidth="1.800" />
        {[13, 24, 35].map(y => <circle key={y} cx="57" cy={y} r="4.200" fill={M.focus} stroke={M.ink} />)}
      </>
    )}
  </svg>
);

const FINALS: Choice<'yes' | 'no'>[] = [
  { value: 'yes', label: 'Sim', hint: 'Os melhores de novo', art: <FinalArt hasFinal /> },
  { value: 'no', label: 'Não', hint: 'Vale o melhor tempo', art: <FinalArt hasFinal={false} /> },
];

export const getRaceQuestions: GetQuestions = ({ values, set, venue }) => {
  const isPool = venue === 'pool';
  const starts = getStarts(isPool);
  const pickStart = (start: RaceStart) => {
    set('start', start);
    if (start === 'lanes' && venue === 'road') set('venue', 'track');
    if (start === 'single' && venue === 'track') set('venue', 'road');
  };
  return [
    {
      id: 'start',
      title: 'Como é a largada?',
      fields: [],
      isChoice: true,
      content: answer => <ChoiceList label="Largada" choices={starts} value={values.start} onPick={value => answer(() => pickStart(value))} />,
      answer: { label: 'Largada', value: starts.find(({ value }) => value === values.start)?.label },
    },
    {
      id: 'lanes',
      follows: ['start'],
      skip: values.start !== 'lanes',
      title: 'Quantas raias dá para usar?',
      fields: [],
      content: (
        <>
          <div className="flex h-[260px] flex-col justify-center"><LanePreview place={isPool ? 'pool' : 'track'} lanes={values.lanes} /></div>
          <Stepper label="Raias" unit="raias" min={2} max={10} value={values.lanes} onChange={lanes => set('lanes', lanes)} />
        </>
      ),
      answer: values.start === 'lanes' ? { label: 'Raias', value: values.lanes } : undefined,
    },
    {
      id: 'final',
      follows: ['start'],
      skip: values.start === 'single',
      title: 'Vai ter bateria final?',
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList label="Bateria final" choices={FINALS} value={values.hasFinal ? 'yes' : 'no'} onPick={value => answer(() => set('hasFinal', value === 'yes'))} />
      ),
      answer: values.start === 'single' ? undefined : { label: 'Bateria final', value: values.hasFinal ? 'Sim' : 'Não' },
    },
  ];
};
