import { useState } from 'react';
import '@/styles/boards/games.css';
import type { PlannerProps } from '../board';
import { PlanConflict } from '../PlanConflict';
import { PlanHeader } from '../PlanHeader';
import { GamesBoard } from './GamesBoard';
import { GamesStart } from './GamesStart';
import { useGamesPlan } from './useGamesPlan';

/** Primeiro as duas perguntas e o sorteio, depois os jogos em cima do desenho */
export function GamesScreen(props: PlannerProps) {
  const { modality, entrants, onBack } = props;
  const games = useGamesPlan(props);
  const { rules, noun, plan, canEdit, editor } = games;
  const [isRedrawing, setIsRedrawing] = useState(false);

  // Se um resultado chega durante as perguntas, já não dá para sortear de novo
  if (plan && (!isRedrawing || games.hasStarted || editor.conflict)) return <GamesBoard {...{ games, modality, entrants, canEdit, onBack }} onRedraw={() => setIsRedrawing(true)} />;
  return (
    <div className="space-y-3">
      <PlanHeader modality={modality} onBack={onBack} />
      {editor.conflict && <PlanConflict conflict={editor.conflict} describe={() => null} />}
      {canEdit ? (
        <GamesStart
          rules={rules}
          entrants={entrants}
          getColor={games.getColor}
          isWoman={games.isWoman}
          current={plan ? { groupCount: plan.groups?.length ?? 0, courts: plan.size / 2 } : undefined}
          onDraw={choice => { games.draw(choice); setIsRedrawing(false); window.scrollTo(0, 0); }}
          onCancel={plan ? () => setIsRedrawing(false) : undefined}
        />
      ) : <p className="rounded-lg bg-muted p-4">{noun.isMasculine ? 'Os' : 'As'} {noun.many} desta prova ainda não foram {noun.isMasculine ? 'montados' : 'montadas'}.</p>}
    </div>
  );
}
