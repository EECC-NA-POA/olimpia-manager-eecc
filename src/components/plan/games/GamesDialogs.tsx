import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getMaxCourts, parseSlot } from '@/lib/games';
import { toFinalScore } from '@/lib/gameText';
import { countNoun, toSentence } from '@/lib/planText';
import { cn } from '@/lib/utils';
import { askCourts, CourtsPicker } from './CourtsPicker';
import { describeNote } from './gamePages';
import { Standings } from './Standings';
import type { GamesPlan } from './useGamesPlan';
import { toText } from './words';
import { bit, t } from '@/i18n/t';

interface GamesDialogProps {
  games: GamesPlan;
  onClose: () => void;
}

const GamesDialog = ({ title, description, onClose, children }: { title: string; description: string; onClose: () => void; children: ReactNode }) => (
  <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="max-w-lg p-4 sm:p-6">
      <DialogHeader>
        <DialogTitle className="text-balance leading-6">{title}</DialogTitle>
        <DialogDescription className="text-balance">{description}</DialogDescription>
      </DialogHeader>
      {children}
    </DialogContent>
  </Dialog>
);

/** Perdeu ou ganhou uma mesa: com jogo já lançado, só os que faltam mudam de lugar */
export function CourtsDialog({ games, count, onClose }: GamesDialogProps & { count: number }) {
  const { rules, plan, noun, isTeam, isWoman, hasStarted, setCourts } = games;
  const { place } = rules.sport;
  const current = plan!.size / 2;
  // Quem saiu pode deixar mesas demais
  const [courts, setValue] = useState(Math.min(current, getMaxCourts(rules, count)));
  return (
    <GamesDialog
      title={askCourts(rules)}
      description={hasStarted
        ? t`Só mudam ${noun.isMasculine ? bit`os` : bit`as`} ${noun.many} que faltam. O número de cada ${noun.one} continua o mesmo.`
        : t`${noun.isMasculine ? bit`Os` : bit`As`} ${noun.many} vão ser ${noun.isMasculine ? bit`feitos` : bit`feitas`} de novo com os mesmos adversários.${plan!.isDraft ? bit`` : bit` Os atletas já veem onde estão hoje.`}`}
      onClose={onClose}
    >
      <CourtsPicker rules={rules} count={count} isTeam={isTeam} courts={courts} isWoman={isWoman} onChange={setValue} />
      <Button size="lg" className="w-full text-base" disabled={courts === current} onClick={() => { setCourts(courts); onClose(); }}>{t`Usar ${countNoun(courts, place)}`}</Button>
    </GamesDialog>
  );
}

/** A conta não separou, e o regulamento de cada evento desempata do seu jeito */
export function TieDialog({ games }: Pick<GamesDialogProps, 'games'>) {
  const { tie, askTie, describePass } = games;
  if (!tie) return null;
  return (
    <GamesDialog
      title={t`Quem ${describePass(tie.slot)}?`}
      description={t`${parseSlot(tie.slot) ? bit`Os números ficaram iguais em tudo. ` : bit``}Decida pelo regulamento ou por sorteio, e toque em quem passa.`}
      onClose={() => askTie(null)}
    >
      <ChoiceList
        label={t('Quem empatou')}
        value={null}
        choices={tie.tied.map(id => ({ value: id, label: games.getName(id), hint: games.byId.get(id)?.members ? undefined : games.byId.get(id)?.branchName }))}
        onPick={id => { games.choose(tie.slot, id); askTie(null); }}
      />
    </GamesDialog>
  );
}

/** A tabela do grupo e os jogos dele, na ordem */
export function GroupDialog({ games, group, title, onClose }: GamesDialogProps & { group: number; title: string }) {
  const { tournament, noun, rules, getLabel } = games;
  const own = tournament.games.filter(game => game.group === group);
  return (
    <GamesDialog title={title} description={t('Só a organização e os juízes veem esta tabela.')} onClose={onClose}>
      <Standings games={games} group={group} title={t('Tabela')} isReadOnly onAsk={onClose} />
      <ol className="divide-y rounded-lg border bg-white">
        {own.map(game => {
          const { number, sides, result } = game;
          const names = sides.map(({ id, slot }) => getLabel(id ?? slot));
          const score = !result || rules.sport.moves ? 'x' : toText(toFinalScore(rules, result).score);
          const note = describeNote(games, game);
          return (
            <li key={number} className="px-2 py-2 sm:px-3">
              <span className="block text-xs text-gray-600">{t`${toSentence(noun.one)} ${number}${!result && bit`, falta`}`}</span>
              <span className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-baseline gap-1.5">
                {names.map((name, index) => (
                  <span key={index} className={cn('break-words leading-5', index === 0 ? 'order-1 text-right' : 'order-3', result?.winner === index && 'font-bold')}>{name}</span>
                ))}
                <span className="order-2 font-display text-lg font-bold leading-5">{score}</span>
              </span>
              {note && <span className="block text-center text-sm text-gray-700">{note}</span>}
            </li>
          );
        })}
      </ol>
    </GamesDialog>
  );
}
