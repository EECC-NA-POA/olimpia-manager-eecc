import { type Choice, ChoiceList, NumberChoice } from '@/components/ui/choice-list';
import { GamePreview } from '@/components/venue/GamePreview';
import { VenueMini } from '@/components/venue/VenueMini';
import { getGameNoun, toSentence } from '@/lib/planText';
import { describeParts, type GameRules, getNeeded, getPart, isSport, toGameRules } from '@/lib/sports';
import { type GameResult, getGameRules } from '@/lib/templates/games';
import { cn } from '@/lib/utils';
import type { GetQuestions } from './question';
import { bit, t } from '@/i18n/t';

const plateClass = 'flex h-12 w-16 shrink-0 items-center justify-center rounded-md bg-olimpics-green-deep text-white';

/** A plaquinha do placar com o que o juiz escreve */
const Plate = ({ children, unit }: { children: string; unit: string }) => (
  <span className={cn(plateClass, 'flex-col')} aria-hidden>
    <span className="font-display text-2xl font-bold leading-6">{children}</span>
    <span className="text-xs leading-3">{unit}</span>
  </span>
);

const RESULTS: Choice<GameResult>[] = [
  { value: 'wins', label: t('As vitórias'), hint: t('Ganha quem vencer mais'), art: <Plate unit={t('vitórias')}>3</Plate> },
  { value: 'points', label: t('Os pontos'), hint: t('Exemplo: vitória vale 3 e empate vale 1'), art: <Plate unit={t('pontos')}>7</Plate> },
  { value: 'match', label: t('O placar'), hint: t('Quando só se enfrentam uma vez'), art: <Plate unit={t('placar')}>2 x 1</Plate> },
];

/** Uma caixa por set, ou o tempo dividido */
const PartsArt = ({ format: { melhor_de, tempos } }: GameRules) => (
  <span className={cn(plateClass, 'gap-1 px-1.5')} aria-hidden>
    {Array.from({ length: tempos ?? melhor_de }, (_, index) => <span key={index} className={cn('flex-1 rounded-sm bg-white', tempos ? 'h-3' : 'h-7 max-w-3')} />)}
  </span>
);

/** Tudo o que dá para responder em "Quantos sets?". Na queimada e em "Outro" há tempos e também partidas: o jeito mais comum vem primeiro. */
function listParts({ venue, sport: { options, usual } }: GameRules) {
  const kinds = [(options.tempos ?? []).map(tempos => ({ tempos })), (options.melhor_de ?? []).map(melhor_de => ({ melhor_de }))];
  return (usual.tempos ? kinds : kinds.reverse()).flat().map(format => toGameRules(venue, format));
}

function toPartChoice(rules: GameRules): Choice<string> {
  const { one, isMasculine } = getPart(rules);
  const label = describeParts(rules);
  const needed = getNeeded(rules);
  return {
    value: label,
    label,
    hint: rules.format.tempos ? rules.sport.inParts && t('Vale o placar no fim') : needed > 1 ? t`Ganha quem vencer ${needed}` : t`${isMasculine ? bit`Um` : bit`Uma`} ${one} só decide`,
    art: <PartsArt {...rules} />,
  };
}

export const getGameQuestions: GetQuestions = ({ values, set, venue, rules: { modality } }) => {
  const rules = getGameRules({ ...values, venue });
  const parts = rules ? listParts(rules) : [];
  const part = rules && getPart(rules);
  const isTimed = !!rules?.format.tempos;
  const goals = rules?.sport.options[isTimed ? 'minutos' : 'ate'] ?? [];
  const goal = isTimed ? rules.format.minutos : rules?.format.ate;
  const goalUnit = isTimed ? t('minutos') : rules?.sport.unit.many;
  return [
    {
      id: 'gameResult',
      follows: ['venue'],
      skip: !!rules,
      title: t('O que o juiz anota de cada um no fim?'),
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList<GameResult | 'games'>
          label={t('O que o juiz anota')}
          // Regra de antes: dá para passar para o placar jogo a jogo
          choices={isSport(venue) ? [{ value: 'games', label: t`O placar de cada ${getGameNoun(toGameRules(venue)).one}`, hint: t('A tabela e as finais saem sozinhas'), art: <VenueMini venue={venue} /> }, ...RESULTS] : RESULTS}
          value={values.gameResult}
          onPick={value => answer(() => value === 'games' ? set('gameFormat', {}) : set('gameResult', value))}
        />
      ),
      answer: rules ? undefined : { label: t('O juiz anota'), value: RESULTS.find(({ value }) => value === values.gameResult)?.label },
    },
    {
      id: 'gameParts',
      follows: ['venue', 'gameResult'],
      skip: parts.length < 2,
      title: rules?.sport.inParts ? t('Como se divide o jogo?') : rules?.sport.options.tempos ? t('Quantos tempos?') : t`${part?.isMasculine ? bit`Quantos` : bit`Quantas`} ${part?.many}?`,
      fields: [],
      isChoice: true,
      content: answer => rules && (
        <>
          <GamePreview rules={rules} modality={modality} />
          <ChoiceList
            label={t('Como se divide')}
            choices={parts.map(toPartChoice)}
            value={describeParts(rules)}
            onPick={value => answer(() => {
              const { melhor_de, tempos } = parts.find(option => describeParts(option) === value)!.format;
              set('gameFormat', { ...rules.format, melhor_de, tempos });
            })}
          />
        </>
      ),
      answer: parts.length < 2 ? undefined : { label: rules.sport.inParts ? t('Divisão') : rules.sport.options.tempos ? t('Tempos') : toSentence(part.many), value: describeParts(rules) },
    },
    {
      id: 'gameGoal',
      follows: ['venue', 'gameResult', 'gameParts'],
      skip: goals.length < 2 || rules.sport.isGoalKnown,
      title: isTimed ? t`Quantos minutos cada ${part.one}?` : t`Cada ${part?.one} vai até quantos ${goalUnit}?`,
      fields: [],
      isChoice: true,
      content: answer => rules && (
        <>
          <GamePreview rules={rules} modality={modality} />
          <NumberChoice label={toSentence(goalUnit)} numbers={goals} value={goal} onPick={value => answer(() => set('gameFormat', { ...rules.format, [isTimed ? 'minutos' : 'ate']: value }))} />
        </>
      ),
      answer: goals.length < 2 ? undefined : { label: t`Cada ${part.one}${isTimed ? bit`` : bit` vai até`}`, value: `${goal} ${goalUnit}` },
    },
  ];
};
