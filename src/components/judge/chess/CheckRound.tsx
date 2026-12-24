import { ChessRound, useNamesPerPage } from '@/components/venue/ChessRound';
import type { Game, PlayedRound } from '@/lib/boardGames';
import { listNamePages } from '@/lib/chessTables';
import { type Desk, Footer, getResultPiece, Main, RoundCount, Top } from './parts';
import { t } from '@/i18n/t';

const getSignature = (number: number, games: Game[]) => `${number}/${games.map(({ board, outcome }) => `${board}:${outcome}`).join()}`;

/** A primeira aba que ainda falta conferir */
export function findUnchecked(round: PlayedRound, number: number, boards: number, perPage: number, checked: string[]) {
  return Math.max(0, listNamePages(round.games, round.free, boards, perPage).findIndex(({ tables }) => !checked.includes(getSignature(number, tables))));
}

interface CheckRoundProps {
  desk: Desk;
  round: PlayedRound;
  number: number;
  rounds: number;
  page: number;
  onPage: (page: number) => void;
  /** As abas já conferidas, com os resultados de quando foram. Mudou um resultado, a aba dele volta a faltar. */
  checked: string[];
  onCheck: (signature: string) => void;
  onOpen: (board: number) => void;
  onBack: () => void;
  /** Vem depois da última rodada: encerra */
  isLast: boolean;
  onConfirm: () => void;
}

/** 4. Conferir, um pouco de mesas por vez, na mesma ordem do papel */
export function CheckRound({ desk, round, number, rounds, page, onPage, checked, onCheck, onOpen, onBack, isLast, onConfirm }: CheckRoundProps) {
  const signatures = listNamePages(round.games, round.free, desk.boards, useNamesPerPage()).map(({ tables }) => getSignature(number, tables));
  const isChecked = (index: number) => checked.includes(signatures[index]);
  const others = signatures.map((_, index) => index).filter(index => index !== page && !isChecked(index));
  return (
    <>
      <Top title={t('Está certo?')} onBack={onBack} side={<RoundCount number={number} rounds={rounds} />} />
      <ChessRound
        {...desk}
        tables={round.games}
        free={round.free}
        page={page}
        onPage={onPage}
        isChecked={isChecked}
        getPiece={(id, board) => ({ ...getResultPiece(round.games, id), ...(board !== null && { onPick: () => onOpen(board) }) })}
      />
      <Footer>
        {others.length > 0
          ? <Main onClick={() => { onCheck(signatures[page]); onPage(others.find(index => index > page) ?? others[0]); }}>{t('Certo, ver as outras mesas')}</Main>
          : <Main onClick={onConfirm}>{isLast ? t('Está certo, encerrar') : t`Está certo, montar a rodada ${number + 1}`}</Main>}
      </Footer>
    </>
  );
}
