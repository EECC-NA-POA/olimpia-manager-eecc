import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ChessRound } from '@/components/venue/ChessRound';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useBackButton } from '@/hooks/useBackButton';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import { listPeople, type Round } from '@/lib/boardGames';
import { abbreviateName, getFirstName } from '@/lib/names';
import { joinNames } from '@/lib/text';
import type { Draft } from './draft';
import { Outside } from './Outside';
import { type Desk, Extra, Footer, Main, Top } from './parts';
import { t } from '@/i18n/t';

/** Entrou ou saiu alguém: os pares são feitos de novo */
const PAIR_AGAIN = { swaps: [], pairs: undefined };

interface NextRoundProps {
  desk: Desk;
  number: number;
  round: Round;
  draft: Draft;
  /** Quem cancelou a inscrição */
  left: string[];
  /** Em todos contra todos, só entra alguém no lugar da folga */
  canAdd: boolean;
  onChange: (change: Partial<Draft>) => void;
  onBack: () => void;
  onStop: () => void;
  onPublish: () => void;
}

/** 5. A próxima rodada, já montada: o juiz troca quem quiser e mostra */
export function NextRound({ desk, number, round, draft, left, canAdd, onChange, onBack, onStop, onPublish }: NextRoundProps) {
  const { tournament: { players }, getName, people } = desk;
  const [page, setPage] = useState(0);
  const [inHand, setInHand] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'outside' | 'stop' | null>(null);
  // Com alguém na mão, a correção de outro juiz não pode refazer os pares embaixo do dedo
  usePauseRefresh(inHand !== null);
  // Os botões mudam embaixo do dedo
  const hold = (id: string | null) => { ignoreSecondTap(); setInHand(id); };
  useBackButton(inHand ? 1 : 0, () => setInHand(null));

  const inside = listPeople(round);
  const outside = [...people.values()].filter(({ id }) => !inside.includes(id));
  const find = (id: string) => players.find(player => player.id === id);
  const hadBye = round.free.filter(({ id, situation }) => situation === 'Folga' && find(id)?.hadFreePoint).map(({ id }) => getFirstName(getName(id)));

  const pick = (id: string) => {
    if (inHand && inHand !== id) onChange({ swaps: [...draft.swaps, [inHand, id]] });
    hold(inHand ? null : id);
  };
  const add = (id: string) => {
    onChange({ added: [...draft.added.filter(other => other !== id), id], removed: draft.removed.filter(other => other !== id), ...PAIR_AGAIN });
    setDialog(null);
  };
  const remove = (id: string) => {
    onChange({ removed: [...draft.removed, id], added: draft.added.filter(other => other !== id), ...PAIR_AGAIN });
    hold(null);
  };

  return (
    <>
      {inHand ? (
        <div className="mr-9 flex h-12 shrink-0 items-center gap-2 rounded-xl bg-[#EE7E01] pl-3 pr-0.5 text-[#201400]" aria-live="polite">
          <p className="min-w-0 flex-1 font-display text-xl font-bold leading-[22px]">{t`Trocar ${abbreviateName(getName(inHand))} com quem?`}</p>
          <button type="button" className="h-11 shrink-0 rounded-lg bg-white px-3 font-semibold" onClick={() => hold(null)}>{t('Desistir')}</button>
        </div>
      ) : (
        <Top
          title={t`Rodada ${number}`}
          onBack={onBack}
          side={<Button type="button" variant="outline" className="h-11 shrink-0 px-3" onClick={() => setDialog('stop')}>{t('Parar aqui')}</Button>}
        />
      )}
      <ChessRound
        {...desk}
        tables={round.games}
        free={round.free}
        page={page}
        onPage={setPage}
        getPiece={id => ({
          onPick: () => pick(id),
          ...(inHand === id ? { tone: 'selected', action: t('Na sua mão') } : inHand && { tone: 'target', action: t`Troca com ${getFirstName(getName(inHand))}` }),
        })}
        getAlert={({ white, black }) => find(white!)?.opponents.includes(black!) ? t('Já jogaram') : undefined}
      />
      {hadBye.length > 0 && <p role="alert" className="text-sm font-semibold text-red-700">{t`${joinNames(hadBye)} já folgou antes.`}</p>}
      <Footer>
        {inHand ? <Extra onClick={() => remove(inHand)}>{t('Tirar desta rodada')}</Extra> : (
          <>
            {outside.length > 0 && <Extra onClick={() => setDialog('outside')}>{t`Fora (${outside.length})`}</Extra>}
            <Main onClick={onPublish}>{t`Mostrar a rodada ${number}`}</Main>
          </>
        )}
      </Footer>
      {dialog === 'outside' && (
        <Outside
          text={canAdd ? t('Toque na pessoa e ela entra. Os pares são feitos de novo.') : t('Aqui todos jogam contra todos, e já não há vaga para mais ninguém.')}
          people={canAdd ? outside.map(({ id, name, number: tag, branchName }) => ({
            id, label: name, number: tag,
            hint: draft.removed.includes(id) ? t('Você tirou desta rodada') : left.includes(id) ? t('Saiu da modalidade') : [tag && t`Nº ${tag}`, branchName].filter(Boolean).join(', '),
          })) : []}
          onPick={add}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'stop' && (
        <ConfirmDialog
          title={t`Parar antes da rodada ${number}?`}
          description={t('A disputa acaba agora, com os pontos até aqui.')}
          confirmLabel={t('Parar e encerrar')}
          onConfirm={() => { setDialog(null); onStop(); }}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
