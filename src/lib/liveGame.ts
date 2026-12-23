import type { Outcome, Reason } from './games/notes';
import { type GameRules, getGoal, getNeeded, getWalkover, isSetOver, type Pair, type Side, toPair, toSetScore } from './sports';

/** Um toque do juiz. O lado é sempre a equipe ou a pessoa, nunca a esquerda ou a direita: a virada não mexe no que já foi marcado. */
export type Touch =
  /** Quem começa sacando */
  | { type: 'serve'; side: Side }
  /** No basquete vale 1, 2 ou 3. No tênis é um game, no cabo é a puxada. */
  | { type: 'point'; side: Side; value?: number }
  /** Termina o tempo, ou a partida da queimada */
  | { type: 'close' }
  /** Continua depois da virada, do fim do set ou do tempo, e no empate que vai para a prorrogação */
  | { type: 'resume'; hasSwitched: boolean }
  /** Do papel: um set inteiro (`toSetScore`). Sem o placar, o juiz só sabe quem ganhou. */
  | { type: 'set'; winner: Side; score?: Pair }
  /** Do papel: o placar final do jogo de tempo */
  | { type: 'total'; score: Pair }
  | { type: 'penalties'; score: Pair }
  /** Luta decidida, W.O., desistência ou desclassificação. Vencedor nulo: nenhum dos dois veio. */
  | { type: 'finish'; winner: Side | null; move?: string; reason?: Reason }
  | { type: 'swapSides' }
  | { type: 'swapServer' };

export interface LiveGame {
  /**
   * `switch`: hora de virar, no meio do set. `break`: acabou o set ou o tempo, e falta começar o outro.
   * `tied`: empatou, e alguém tem de ganhar (`sport.tie`).
   */
  step: 'playing' | 'switch' | 'break' | 'tied' | 'over';
  /** O set ou o tempo em jogo, a partir de 0. Na prorrogação, passa do último. */
  index: number;
  /** Do set em jogo ou, nos jogos de tempo, o placar inteiro */
  points: Pair;
  /** Sets, partidas ou puxadas de cada um */
  wins: Pair;
  /** Os sets que acabaram. Nulo quando o juiz não tinha os pontos. */
  sets: (Pair | null)[];
  /** Quem está à esquerda agora */
  left: Side;
  /** Nulo nos esportes sem saque */
  server: Side | null;
  /** Em `switch` e `break`: a regra manda virar de lado? */
  isSwitchDue: boolean;
  outcome: Outcome | null;
}

interface State extends Omit<LiveGame, 'server'> {
  /** Quem sacou primeiro neste set. No tênis, no jogo inteiro. */
  starter: Side;
  /** Quem fez o último ponto do set */
  scorer: Side | null;
}

const START: State = { step: 'playing', index: 0, points: [0, 0], wins: [0, 0], sets: [], left: 0, isSwitchDue: false, outcome: null, starter: 0, scorer: null };

const other = (side: Side): Side => side === 0 ? 1 : 0;
const addTo = (score: Pair, side: Side, value = 1): Pair => side === 0 ? [score[0] + value, score[1]] : [score[0], score[1] + value];
const sum = ([a, b]: Pair) => a + b;
const getLeader = ([a, b]: Pair): Side | null => a === b ? null : a > b ? 0 : 1;

function getServer(rules: GameRules, { index, points, sets, starter, scorer }: State): Side | null {
  const { serve } = rules.sport;
  const total = sum(points);
  const alternate = (turns: number) => turns % 2 === 0 ? starter : other(starter);
  if (serve === 'scorer') return scorer ?? starter;
  if (serve === 'turns') {
    const { to = 0 } = getGoal(rules, index);
    // Empatados a um ponto do fim, o saque troca a cada ponto
    return alternate(Math.min(...points) >= to - 1 ? total : Math.floor(total / (to === 21 ? 5 : 2)));
  }
  if (serve === 'games') {
    const games = sets.reduce((count, set) => count + sum(set ?? [0, 0]), 0);
    // No set que decide, em pontos: 1 saque, e depois 2 de cada
    return alternate(games + (getGoal(rules, index).unit === rules.sport.unit ? total : Math.floor((total + 1) / 2)));
  }
  return null;
}

/** Os pontos de cada set só valem juntos. A puxada do cabo não tem pontos. */
const toSetOutcome = ({ sport }: GameRules, winner: Side, wins: Pair, sets: State['sets']): Outcome =>
  ({ winner, score: wins, ...(sport.unit !== sport.part && sets.every(Boolean) && { sets: sets as Pair[] }) });

/** O próximo set, já com quem começa sacando */
const startSet = ({ sport }: GameRules, state: State): State => ({
  ...state, step: 'playing', index: state.sets.length, points: [0, 0], isSwitchDue: false, scorer: null,
  starter: sport.serve === 'games' ? state.starter : sport.winnerServes ? state.scorer ?? state.starter : other(state.starter),
});

function closeSet(rules: GameRules, state: State, winner: Side, score: Pair | null, isTyped: boolean): State {
  const wins = addTo(state.wins, winner);
  const sets = [...state.sets, score];
  const closed: State = { ...state, wins, sets, points: score ?? [0, 0], scorer: winner };
  if (wins[winner] === getNeeded(rules)) return { ...closed, step: 'over', outcome: toSetOutcome(rules, winner, wins, sets) };
  // Do papel ninguém vira de lado: o set seguinte já abre
  return isTyped ? startSet(rules, closed) : { ...closed, step: 'break', isSwitchDue: rules.sport.switchesAfter?.(score!) ?? true };
}

/** Só o jogo que se decide nos pênaltis acaba empatado, e só em jogo de grupo */
function closeTime({ sport }: GameRules, state: State, isKnockout: boolean): State {
  const winner = getLeader(state.points);
  if (winner === null && (isKnockout || sport.tie !== 'penalties')) return { ...state, step: 'tied' };
  return { ...state, step: 'over', outcome: { winner, score: state.points } };
}

/** Quem ficou recebe o que faltava: os pontos do set em jogo e os outros sets. No jogo de tempo, o placar do W.O., se já não ganhava por mais. */
function completeFor(rules: GameRules, { step, index, points, wins, sets }: State, winner: Side): Outcome {
  const { sport, format: { tempos } } = rules;
  if (sport.moves) return { winner, ...getWalkover(rules, winner) };
  if (tempos) return points[winner] - points[other(winner)] >= sport.walkover! ? { winner, score: points } : { winner, ...getWalkover(rules, winner) };
  const missing = Array.from({ length: getNeeded(rules) - wins[winner] }, (_, offset): Pair | null => {
    const goal = getGoal(rules, sets.length + offset);
    return goal.to ? toSetScore(goal, winner, offset === 0 && step !== 'break' && index === sets.length ? points[other(winner)] : 0) : null;
  });
  return toSetOutcome(rules, winner, addTo(wins, winner, missing.length), [...sets, ...missing]);
}

/** Toque que não cabe nesta hora não muda nada: volta o mesmo estado */
function play(rules: GameRules, state: State, touch: Touch, isKnockout: boolean): State {
  const { sport, format: { tempos } } = rules;
  const { step, index, points, starter, scorer } = state;
  const goal = tempos ? null : getGoal(rules, index);
  const isPlaying = step === 'playing';

  switch (touch.type) {
    case 'serve':
      return sport.serve && isPlaying && state.sets.length === 0 && sum(points) === 0 ? { ...state, starter: touch.side } : state;
    case 'point': {
      if (!isPlaying || sport.moves) return state;
      const { side, value = 1 } = touch;
      // Na bocha, a rodada que passa do fim só vale até ele
      const score = addTo(points, side, Math.min(value, (goal?.limit ?? Infinity) - points[side]));
      const scored: State = { ...state, points: score, scorer: side };
      if (!goal) return sport.tie === 'golden' && index >= tempos! ? closeTime(rules, scored, isKnockout) : scored;
      if (isSetOver(goal, score)) return closeSet(rules, state, side, score, false);
      return sport.switchesAt?.(score, side, goal) ? { ...scored, step: 'switch', isSwitchDue: true } : scored;
    }
    case 'close': {
      if (!isPlaying || sport.moves) return state;
      if (!goal) return index < tempos! - 1 ? { ...state, step: 'break', isSwitchDue: tempos === 3 || (index + 1) * 2 === tempos } : closeTime(rules, state, isKnockout);
      const leader = getLeader(points);
      return goal.to || leader === null ? state : closeSet(rules, state, leader, points, false);
    }
    case 'resume': {
      const left = touch.hasSwitched ? other(state.left) : state.left;
      if (step === 'switch') return { ...state, left, step: 'playing', isSwitchDue: false };
      if (step === 'break') return goal ? { ...startSet(rules, state), left } : { ...state, left, step: 'playing', index: index + 1, isSwitchDue: false };
      return step === 'tied' && sport.tie !== 'penalties' ? { ...state, left, step: 'playing', index: index + 1 } : state;
    }
    case 'set': {
      if (!goal || !isPlaying || sport.moves) return state;
      const { winner, score } = touch;
      if (score) {
        const isFinal = goal.to ? String(toSetScore(goal, winner, score[other(winner)])) === String(score) : true;
        if (!isFinal || getLeader(score) !== winner) return state;
      }
      return closeSet(rules, state, winner, score ?? null, true);
    }
    case 'total':
      return tempos && step !== 'over' ? closeTime(rules, { ...state, points: touch.score, index: Math.max(index, tempos - 1), isSwitchDue: false }, isKnockout) : state;
    case 'penalties': {
      const winner = getLeader(touch.score);
      if (step !== 'tied' || sport.tie !== 'penalties' || winner === null) return state;
      return { ...state, step: 'over', outcome: { winner, score: points, penalties: touch.score } };
    }
    case 'finish': {
      const { winner, move, reason } = touch;
      // Do papel, com o placar já completo, a desistência só diz por que acabou ali
      if (step === 'over') return reason && !state.outcome!.reason && winner !== null && winner === state.outcome!.winner ? { ...state, outcome: { ...state.outcome!, reason } } : state;
      const close = (outcome: Outcome): State => ({ ...state, step: 'over', isSwitchDue: false, outcome });
      if (winner === null) return reason ? close({ winner, score: [0, 0], reason }) : state;
      if (reason) return close({ ...(reason === 'missed' ? { winner, ...getWalkover(rules, winner) } : completeFor(rules, state, winner)), reason });
      const found = sport.moves?.find(({ label }) => label === move);
      return found ? close({ winner, score: toPair(winner, found.value, 0), move }) : state;
    }
    case 'swapSides':
      return step === 'over' ? state : { ...state, left: other(state.left) };
    case 'swapServer':
      if (!sport.serve || !isPlaying) return state;
      return sport.serve === 'scorer' && scorer !== null ? { ...state, scorer: other(scorer) } : { ...state, starter: other(starter) };
  }
}

const replay = (rules: GameRules, touches: Touch[], isKnockout: boolean) => touches.reduce((state, touch) => play(rules, state, touch, isKnockout), START);

/** O jogo sempre refeito da lista de toques: por isso desfazer é tirar o último, e recarregar a tela não perde nada */
export function getLiveGame(rules: GameRules, touches: Touch[], isKnockout: boolean): LiveGame {
  const { starter: _starter, scorer: _scorer, ...state } = replay(rules, touches, isKnockout);
  return { ...state, server: getServer(rules, { ...state, starter: _starter, scorer: _scorer }) };
}

/** Com o toque novo. O que não cabe na hora não entra, para o desfazer nunca parecer que não funcionou. */
export function addTouch(rules: GameRules, touches: Touch[], touch: Touch, isKnockout: boolean): Touch[] {
  const state = replay(rules, touches, isKnockout);
  return play(rules, state, touch, isKnockout) === state ? touches : [...touches, touch];
}

/** Para corrigir: um resultado gravado volta a ser toques, como se tivesse vindo do papel */
export function toTouches({ sport, format: { tempos } }: GameRules, { winner, score, sets, penalties, move, reason }: Outcome): Touch[] {
  if (sport.moves || winner === null && reason || reason === 'missed') return [{ type: 'finish', winner, ...(move && { move }), ...(reason && { reason }) }];
  const typed = (): Touch[] => {
    if (tempos) return [{ type: 'total', score }, ...(penalties ? [{ type: 'penalties' as const, score: penalties }] : [])];
    if (sets) return sets.map(set => ({ type: 'set', winner: getLeader(set)!, score: set }));
    // Sem os pontos: primeiro os sets de quem perdeu, porque o último é sempre de quem ganhou
    return [other(winner!), winner!].flatMap(side => Array.from({ length: score[side] }, (): Touch => ({ type: 'set', winner: side })));
  };
  return [...typed(), ...(reason ? [{ type: 'finish' as const, winner, reason }] : [])];
}
