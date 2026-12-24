import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { Stepper } from '@/components/ui/stepper';
import { SeriesSheet } from '@/components/venue/SeriesSheet';
import { TargetFace } from '@/components/venue/TargetFace';
import { RangePreview } from '@/components/venue/TargetRange';
import { BOWLING_FRAMES, getTargetWords } from '@/lib/targets';
import { PEG_VALUES, type PegValues, type PinCount, toTargetRules } from '@/lib/templates/rounds';
import { toSentence } from '@/lib/planText';
import type { RoundVenue } from '@/lib/venues';
import { NumberField } from './NumberField';
import type { GetQuestions } from './question';
import { showNumber } from '@/i18n/format';
import { bit, t } from '@/i18n/t';

const Art = (props: Parameters<typeof TargetFace>[0]) => <TargetFace {...props} className="h-14 w-[51px] shrink-0" />;

const PIN_COUNTS: Choice<PinCount>[] = [
  {
    value: 'lane', label: t('A pista mostra o total'), hint: t('O juiz copia o total de cada partida'),
    art: <span aria-hidden className="grid h-14 w-[51px] shrink-0 place-items-center rounded-md border-2 border-[#F3E7C9] bg-[#12402A] font-display text-2xl font-bold text-white shadow">148</span>,
  },
  { value: 'judge', label: t('O juiz conta'), hint: t('Os pinos de cada bola. O sistema soma o strike e o spare.'), art: <Art venue="bowling" shots={['7']} /> },
];
/** Na placa, o pino que mais vale: os cinco números não se leem neste tamanho */
const PegArt = ({ value }: { value: PegValues }) => (
  <span aria-hidden className="relative shrink-0">
    <Art venue="pegs" shots={['1', '1']} />
    <b className="absolute -bottom-1.5 -right-1.5 rounded-md bg-[#12402A] px-1.5 font-display text-lg leading-6 text-white">{Math.max(...PEG_VALUES[value])}</b>
  </span>
);
const PEG_CHOICES: Choice<PegValues>[] = [
  { value: 'one', label: t('Todos valem 1'), hint: t('Conta quantas argolas entraram'), art: <PegArt value="one" /> },
  { value: 'units', label: t('De 1 a 5'), hint: t('O mais difícil vale 5'), art: <PegArt value="units" /> },
  { value: 'tens', label: t('De 10 a 50'), hint: t('O mais difícil vale 50'), art: <PegArt value="tens" /> },
];

/** Até quantas pessoas se revezam em cada alvo, e quantas flechas cabem em uma série */
const LIMITS: Record<RoundVenue, { perTarget: number; shots: { min: number; max: number } }> = {
  target: { perTarget: 4, shots: { min: 3, max: 6 } },
  range: { perTarget: 4, shots: { min: 5, max: 10 } },
  bowling: { perTarget: 6, shots: { min: 1, max: 1 } },
  pegs: { perTarget: 6, shots: { min: 1, max: 10 } },
};
const OTHER_LIMITS = { perTarget: 6, shots: { min: 1, max: 12 } };

const PLACE_QUESTIONS: Record<RoundVenue, string> = {
  target: t('Quantos alvos vão estar montados?'),
  range: t('Quantos alvos vão estar montados?'),
  bowling: t('Quantas pistas dá para usar?'),
  pegs: t('Quantos postos de argola vão estar montados?'),
};

export const getRoundQuestions: GetQuestions = ({ form, values, set, venue: currentVenue }) => {
  const venue = currentVenue as RoundVenue | null;
  const { pinCount, pegValues } = values;
  const sheetRules = toTargetRules({ ...values, venue });
  const { targets, perTarget, rounds, shots, max } = sheetRules;
  const { place, round, shot } = getTargetWords(venue, shots);
  const limits = venue ? LIMITS[venue] : OTHER_LIMITS;
  const people = targets * perTarget;
  const total = t`até ${showNumber(max * rounds)} pontos`;
  const summary = venue === 'bowling' ? toSentence(total) : `${rounds * shots} ${rounds * shots === 1 ? shot.one : shot.many}, ${total}`;

  const line = (caption: string) => (
    <div className="flex h-[258px] flex-col justify-center gap-2">
      <RangePreview rules={sheetRules} />
      <p className="text-center">{caption}</p>
    </div>
  );
  const sheet = (
    <div className="space-y-3">
      <SeriesSheet {...sheetRules} />
      <p className="text-center">{summary}</p>
    </div>
  );
  const inTurn = t`${people} ${people === 1 ? bit`pessoa` : bit`pessoas`} por turno`;

  return [
    {
      id: 'targets',
      follows: ['venue'],
      title: venue ? PLACE_QUESTIONS[venue] : t('Quantos postos vão funcionar ao mesmo tempo?'),
      fields: [],
      content: <>{line(inTurn)}<Stepper label={toSentence(place.many)} unit={targets === 1 ? place.one : place.many} min={1} max={12} value={targets} onChange={value => set('targets', value)} /></>,
      answer: { label: toSentence(place.many), value: targets },
    },
    {
      id: 'perTarget',
      follows: ['venue'],
      title: t`Quantas pessoas em cada ${place.one}?`,
      hint: venue === 'bowling' || venue === 'pegs' ? t('Elas se revezam, uma de cada vez.') : undefined,
      fields: [],
      content: <>{line(inTurn)}<Stepper label={t('Pessoas')} unit={perTarget === 1 ? t('pessoa') : t('pessoas')} min={1} max={limits.perTarget} value={perTarget} onChange={value => set('perTarget', value)} /></>,
      answer: { label: t`Pessoas em cada ${place.one}`, value: perTarget },
    },
    {
      id: 'pinCount',
      follows: ['venue'],
      skip: venue !== 'bowling',
      title: t('Quem conta os pinos?'),
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList
          label={t('Quem conta os pinos')}
          choices={PIN_COUNTS}
          value={pinCount}
          onPick={value => answer(() => {
            if (value !== pinCount) set('rounds', value === 'judge' ? BOWLING_FRAMES : 2);
            set('pinCount', value);
          })}
        />
      ),
      answer: venue === 'bowling' ? { label: t('Quem conta os pinos'), value: PIN_COUNTS.find(({ value }) => value === pinCount)?.label } : undefined,
    },
    {
      id: 'pegValues',
      follows: ['venue'],
      skip: venue !== 'pegs',
      title: t('Quanto vale cada pino?'),
      fields: [],
      isChoice: true,
      content: answer => <ChoiceList label={t('Valor dos pinos')} choices={PEG_CHOICES} value={pegValues} onPick={value => answer(() => set('pegValues', value))} />,
      answer: venue === 'pegs' ? { label: t('Cada pino'), value: PEG_CHOICES.find(({ value }) => value === pegValues)?.label } : undefined,
    },
    {
      id: 'rounds',
      follows: ['venue', 'pinCount'],
      title: t`Quantas ${round.many} cada pessoa ${venue === 'target' || venue === 'range' ? bit`atira` : venue ? bit`joga` : bit`faz`}?`,
      fields: [],
      content: (
        <>
          {sheet}
          <Stepper label={toSentence(round.many)} unit={rounds === 1 ? round.one : round.many} min={1} max={venue === 'bowling' && pinCount === 'judge' ? BOWLING_FRAMES : 20} value={rounds} onChange={value => set('rounds', value)} />
        </>
      ),
      answer: { label: toSentence(round.many), value: rounds },
    },
    {
      id: 'shots',
      follows: ['venue'],
      skip: venue === 'bowling',
      title: t`${shot.isMasculine ? bit`Quantos` : bit`Quantas`} ${shot.many} em cada ${round.one}?`,
      fields: [],
      content: <>{sheet}<Stepper label={toSentence(shot.many)} unit={shots === 1 ? shot.one : shot.many} {...limits.shots} step={venue === 'range' && shots % 5 === 0 ? 5 : 1} value={shots} onChange={value => set('shots', value)} /></>,
      answer: venue === 'bowling' ? undefined : { label: t`${toSentence(shot.many)} em cada ${round.one}`, value: `${shots}. ${toSentence(summary)}.` },
    },
    {
      id: 'shotValue',
      follows: ['venue'],
      skip: venue !== null,
      title: t('Quanto vale cada jogada, no máximo?'),
      fields: ['shotValue'],
      focus: 'shotValue',
      hideLabels: true,
      content: <NumberField form={form} name="shotValue" label={t('Valor máximo')} />,
      answer: venue ? undefined : { label: t('Cada jogada vale até'), value: `${values.shotValue}. ${summary}.` },
    },
  ];
};
