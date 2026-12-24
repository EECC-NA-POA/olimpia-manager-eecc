import { useEffect } from 'react';
import { type Choice, ChoiceList, NumberChoice } from '@/components/ui/choice-list';
import { Button } from '@/components/ui/button';
import { Stepper } from '@/components/ui/stepper';
import { ChessPreview } from '@/components/venue/ChessHall';
import { ChessSystemArt } from '@/components/venue/ChessSystemArt';
import { useAuth } from '@/contexts/AuthContext';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import { getFormat, type System } from '@/lib/boardGames';
import { countNoun } from '@/lib/planText';
import type { ChessAnswers } from '@/lib/templates/chess';
import type { ChessVenue } from '@/lib/venues';
import type { GetQuestions } from './question';
import { bit, t } from '@/i18n/t';

const MAX_BOARDS = 40;
const SHORTCUTS = [5, 10, 15, 20];
const SYSTEMS: Choice<System>[] = [
  { value: 'suico', label: t('O sistema escolhe'), hint: t('Conforme quantas pessoas vierem') },
  { value: 'todos', label: t('Todos contra todos'), hint: t('Bom até 8 pessoas') },
];
const ROUND: Parameters<typeof countNoun>[1] = { one: t('rodada'), many: t('rodadas') };

/** Quantas pessoas têm a inscrição confirmada. Vazio enquanto não chega. */
function useConfirmedCount(modalityId: number) {
  const { currentEventId } = useAuth();
  return useNumberedAthletes(currentEventId ?? '', modalityId, !!currentEventId).data?.length;
}

function BoardsQuestion({ modalityId, boards, onChange }: { modalityId: number; boards: number; onChange: (boards: number) => void }) {
  const count = useConfirmedCount(modalityId);
  // Sem resposta ainda: um tabuleiro para cada dupla de confirmados
  useEffect(() => {
    if (boards === 0 && count !== undefined) onChange(count > 1 ? Math.min(MAX_BOARDS, Math.ceil(count / 2)) : 10);
  }, [boards, count, onChange]);
  const shown = boards || 10;
  const turns = Math.ceil(Math.floor((count ?? 0) / 2) / shown);
  return (
    <>
      <div className="flex h-60 flex-col justify-center"><ChessPreview boards={shown} /></div>
      <Stepper label={t('Tabuleiros')} unit={t('tabuleiros')} min={1} max={MAX_BOARDS} value={shown} onChange={onChange} />
      <div role="group" aria-label={t('Atalhos')} className="grid grid-cols-4 gap-2">
        {SHORTCUTS.map(number => (
          <Button key={number} type="button" variant="outline" className="h-11 text-base" aria-pressed={number === shown} aria-label={t`${number} tabuleiros`} onClick={() => onChange(number)}>{number}</Button>
        ))}
      </div>
      <p className="min-h-12 text-center" aria-live="polite">
        {turns > 1 ? t`Hoje são ${count} pessoas: cada rodada sai em ${turns} turnos.` : t`${shown * 2} pessoas jogam ao mesmo tempo.`}
      </p>
    </>
  );
}

function SystemQuestion({ modalityId, venue, system, onChange }: { modalityId: number; venue: ChessVenue; system: System; onChange: (system: System) => void }) {
  const count = useConfirmedCount(modalityId) ?? 0;
  const { rounds } = getFormat(count, { system, rounds: 0 });
  return (
    <>
      <ChessSystemArt venue={venue} system={system} />
      <p className="text-center" aria-live="polite">
        {count > 1 ? t`Hoje são ${count} pessoas: ${rounds === 1 ? bit`seria` : bit`seriam`} ${countNoun(rounds, ROUND)}.` : t('Ninguém fica de fora: todos jogam todas as rodadas.')}
      </p>
      <ChoiceList<System> label={t('Como vai ser a disputa')} isSelection choices={SYSTEMS} value={system} onPick={onChange} />
    </>
  );
}

const getRoundsLabel = ({ swissRounds }: ChessAnswers) => swissRounds ? String(swissRounds) : t('Pelo número de pessoas');

export const getChessQuestions: GetQuestions = ({ values, set, rules: { modalityId }, venue }) => {
  const { boards, system, swissRounds } = values;
  return [
    {
      id: 'boards',
      title: t('Quantos tabuleiros vocês têm?'),
      fields: [],
      content: <BoardsQuestion modalityId={modalityId} boards={boards} onChange={number => set('boards', number)} />,
      answer: { label: t('Tabuleiros'), value: boards || 10 },
    },
    {
      id: 'system',
      title: t('Como vai ser a disputa?'),
      fields: [],
      content: <SystemQuestion modalityId={modalityId} venue={venue === 'checkers' ? 'checkers' : 'chess'} system={system} onChange={value => set('system', value)} />,
      answer: { label: t('Disputa'), value: SYSTEMS.find(({ value }) => value === system)?.label },
    },
    {
      id: 'swissRounds',
      title: t('Quantas rodadas?'),
      hint: t('Com até 6 pessoas são sempre as que faltam para todos jogarem com todos.'),
      fields: [],
      isChoice: true,
      skip: true,
      content: answer => (
        <>
          <ChoiceList label={t('Rodadas')} choices={[{ value: 'auto', label: t('O sistema escolhe'), hint: t('5, 6 ou 7, pelo número de pessoas') }]} value={swissRounds ? null : 'auto'} onPick={() => answer(() => set('swissRounds', 0))} />
          <NumberChoice label={t('Número de rodadas')} numbers={[3, 4, 5, 6, 7]} value={swissRounds} onPick={number => answer(() => set('swissRounds', number))} />
        </>
      ),
      answer: system === 'suico' ? { label: t('Rodadas'), value: getRoundsLabel(values) } : undefined,
    },
  ];
};
