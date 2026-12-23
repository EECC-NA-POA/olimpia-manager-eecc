import { type Choice, ChoiceList, ToggleList } from '@/components/ui/choice-list';
import { Stepper } from '@/components/ui/stepper';
import { LanePreview } from '@/components/venue/LaneBoard';
import { MATERIALS as M } from '@/components/venue/materials';
import { RelayPreview } from '@/components/venue/RelayTrack';
import { StartPreview } from '@/components/venue/StartBoard';
import { VenueMini } from '@/components/venue/VenueMini';
import { isTeamModality } from '@/hooks/useEventModalities';
import { joinNames } from '@/lib/text';
import { getTogether, isOpenStart, nameRaces } from '@/lib/raceStart';
import { getRaceStart, hasLanes, type RaceStart, RELAY_SIZE } from '@/lib/templates/race';
import type { RaceVenue, Venue } from '@/lib/venues';
import type { ModalityRules } from '../useModalityRules';
import type { GetQuestions } from './question';

const getStarts = (venue: Venue | null, isTeam: boolean): Choice<RaceStart>[] => {
  const waves = <VenueMini venue="waves" />;
  const crowd = <VenueMini venue="crowd" />;
  if (!hasLanes(venue)) {
    return [
      { value: 'single', label: 'Todos juntos', hint: 'Uma largada só', art: crowd },
      { value: 'heats', label: 'Em ondas', hint: 'Uma turma de cada vez', art: waves },
    ];
  }
  const isPool = venue === 'pool';
  const lanes = isTeam ? isPool ? 'relayPool' : 'relay' : isPool ? 'pool' : 'track';
  return [
    { value: 'lanes', label: 'Em raias', hint: isTeam ? 'Cada equipe na sua' : 'Cada um na sua', art: <VenueMini venue={lanes} /> },
    { value: 'heats', label: 'Em turmas, sem raias', hint: 'Uma turma de cada vez', art: waves },
    { value: 'single', label: 'Todos juntos', hint: 'Prova longa, uma largada só', art: crowd },
  ];
};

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

export const getRaceQuestions: GetQuestions = ({ values, set, venue, rules, others }) => {
  const isTeam = isTeamModality(rules.modality);
  const starts = getStarts(venue, isTeam);
  const start = getRaceStart({ start: values.start, venue });
  const place = venue === 'pool' ? 'pool' : 'track';
  const isSameName = ({ modality }: ModalityRules) => modality.nome === rules.modality.nome;
  // A mesma prova em outra categoria vem primeiro: quase sempre é ela
  const candidates = others.filter(isOpenStart).sort((a, b) => Number(isSameName(b)) - Number(isSameName(a)));
  const together = getTogether({ ...values, kind: 'race', venue }, others);
  const asksTogether = start !== 'lanes' && candidates.length > 0;
  const asksFinal = start !== 'single' && hasLanes(venue);
  const perTeam = values.perTeam ?? RELAY_SIZE;
  return [
    {
      id: 'start',
      follows: ['venue'],
      title: 'Como é a largada?',
      fields: [],
      isChoice: true,
      content: answer => <ChoiceList label="Largada" choices={starts} value={start} onPick={value => answer(() => set('start', value))} />,
      answer: { label: 'Largada', value: starts.find(({ value }) => value === start)?.label },
    },
    {
      id: 'together',
      follows: ['venue', 'start'],
      skip: !asksTogether,
      title: 'Quem larga junto?',
      hint: 'Um relógio só para todas. Cada uma continua com os seus resultados.',
      fields: [],
      content: (
        <>
          <StartPreview venue={venue as RaceVenue | null} races={nameRaces([rules, ...together].map(({ modality }) => modality))} />
          <ToggleList
            label="Larga junto com"
            options={candidates.map(({ modalityId, name }) => ({ value: String(modalityId), label: name }))}
            selected={together.map(({ modalityId }) => String(modalityId))}
            onToggle={(value, isOn) => set('together', isOn ? [...values.together, Number(value)] : values.together.filter(id => id !== Number(value)))}
          />
        </>
      ),
      answer: asksTogether ? { label: 'Larga junto com', value: joinNames(together.map(({ name }) => name)) || 'Ninguém' } : undefined,
    },
    {
      id: 'lanes',
      follows: ['venue', 'start'],
      skip: start !== 'lanes',
      title: 'Quantas raias dá para usar?',
      fields: [],
      content: (
        <>
          <div className="flex h-[260px] flex-col justify-center">
            {isTeam ? <RelayPreview place={place} lanes={values.lanes} /> : <LanePreview place={place} lanes={values.lanes} />}
          </div>
          <Stepper label="Raias" unit="raias" min={2} max={10} value={values.lanes} onChange={lanes => set('lanes', lanes)} />
        </>
      ),
      answer: start === 'lanes' ? { label: 'Raias', value: values.lanes } : undefined,
    },
    {
      id: 'final',
      follows: ['venue', 'start'],
      skip: !asksFinal,
      title: 'Vai ter bateria final?',
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList label="Bateria final" choices={FINALS} value={values.hasFinal ? 'yes' : 'no'} onPick={value => answer(() => set('hasFinal', value === 'yes'))} />
      ),
      answer: asksFinal ? { label: 'Bateria final', value: values.hasFinal ? 'Sim' : 'Não' } : undefined,
    },
    {
      id: 'perTeam',
      // O 4 x 100 já diz: só se muda pela revisão
      skip: true,
      title: 'Quantos competem em cada equipe?',
      fields: [],
      content: <Stepper label="Pessoas em cada equipe" unit="pessoas" min={2} max={10} value={perTeam} onChange={value => set('perTeam', value)} />,
      answer: isTeam ? { label: 'Competem em cada equipe', value: perTeam } : undefined,
    },
  ];
};
