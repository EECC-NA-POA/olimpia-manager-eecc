import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import type { GameResult } from '@/lib/templates/games';
import type { GetQuestions } from './question';

/** A plaquinha do placar com o que o juiz escreve */
const Plate = ({ children, unit }: { children: string; unit: string }) => (
  <span className="flex h-12 w-16 shrink-0 flex-col items-center justify-center rounded-md bg-olimpics-green-deep text-white" aria-hidden>
    <span className="font-display text-2xl font-bold leading-6">{children}</span>
    <span className="text-xs leading-3">{unit}</span>
  </span>
);

const RESULTS: Choice<GameResult>[] = [
  { value: 'wins', label: 'As vitórias', hint: 'Ganha quem vencer mais jogos', art: <Plate unit="vitórias">3</Plate> },
  { value: 'points', label: 'Os pontos', hint: 'Exemplo: vitória vale 3 e empate vale 1', art: <Plate unit="pontos">7</Plate> },
  { value: 'match', label: 'O placar', hint: 'Quando é um jogo só', art: <Plate unit="placar">2 x 1</Plate> },
];

export const getGameQuestions: GetQuestions = ({ values, set }) => [
  {
    id: 'gameResult',
    title: 'O que o juiz anota de cada um no fim?',
    fields: [],
    isChoice: true,
    content: answer => <ChoiceList label="O que o juiz anota" choices={RESULTS} value={values.gameResult} onPick={value => answer(() => set('gameResult', value))} />,
    answer: { label: 'O juiz anota', value: RESULTS.find(({ value }) => value === values.gameResult)?.label },
  },
];
