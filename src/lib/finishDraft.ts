import type { FinishDraft } from './finish';

/** `?lancar=`: na hora ou do papel, da prova ou da final dela */
export const FINISH_MODES = ['ao-vivo', 'papel', 'final', 'final-papel'] as const;
export type FinishMode = typeof FINISH_MODES[number];

const PREFIX = 'chegada:';
const getPrefix = (judgeId: string, mode: FinishMode) => `${PREFIX}${judgeId}:${mode}:`;
export const getFinishKey = (judgeId: string, mode: FinishMode, modalityId: number) => getPrefix(judgeId, mode) + modalityId;

interface SavedFinish {
  key: string;
  draft: FinishDraft;
}

const list = (prefix: string): SavedFinish[] => {
  try {
    return Object.keys(localStorage).filter(key => key.startsWith(prefix)).map(key => ({ key, draft: JSON.parse(localStorage.getItem(key)!) }));
  } catch {
    return [];
  }
};

/** A chegada desta prova, mesmo que o juiz a tenha aberto por outra que largou junto */
export const readFinish = (judgeId: string, mode: FinishMode, modalityId: number): SavedFinish | undefined =>
  list(getPrefix(judgeId, mode)).filter(({ draft }) => draft.races.includes(modalityId))
    // Lida do aparelho é página nova: nela o relógio contínuo recomeçou do zero
    .map(({ key, draft }) => ({ key, draft: { ...draft, hasLeft: true } }))[0];

/** Falso sem espaço ou em aba anônima: a prova continua, mas só enquanto a tela estiver aberta */
export function writeFinish(key: string, draft: FinishDraft | null): boolean {
  try {
    if (draft) localStorage.setItem(key, JSON.stringify(draft));
    else localStorage.removeItem(key);
    return true;
  } catch (error) {
    console.error('Falha ao guardar a chegada no aparelho', error);
    return false;
  }
}

/** Largou, ou a folha já tem uma linha, e ninguém terminou */
export const isOpenFinish = ({ start, starts, arrivals, isFinished }: FinishDraft) => !isFinished && (arrivals.length > 0 || (starts.length > 0 && !!start?.wall));
const isRunning = ({ start, isFinished }: FinishDraft) => !!start && !isFinished;

/** Em qual destas modalidades este juiz deixou um relógio correndo */
export const findRunningFinish = (judgeId: string, modalityIds: number[]): { mode: FinishMode; modalityId: number } | undefined =>
  (['ao-vivo', 'final'] as const).flatMap(mode =>
    list(getPrefix(judgeId, mode)).filter(({ draft }) => isRunning(draft)).map(({ key }) => ({ mode, modalityId: Number(key.split(':').at(-1)) })))
    .find(({ modalityId }) => modalityIds.includes(modalityId));

const LONGEST_RACE_MS = 12 * 60 * 60_000;
/** Relógio correndo é uso, mesmo sem ninguém tocar na tela. Um esquecido há muito tempo já não conta. */
export const isFinishRunning = () =>
  list(PREFIX).some(({ draft }) => isRunning(draft) && Date.now() - draft.start!.wall < LONGEST_RACE_MS);
