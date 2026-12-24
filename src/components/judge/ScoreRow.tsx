import { CheckCheck, ChevronRight, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { clearSavedNotices } from './clearSavedNotices';
import { isMisplacedTap } from './noticeShift';
import { describeScore, type ReadScore } from './readScore';
import { ResultText, RowContent } from './RowContent';
import { bit, t } from '@/i18n/t';

/** Uma pessoa ou equipe na lista do juiz */
export interface ListedEntry {
  id: string;
  name: string;
  /** Só pessoa tem */
  number?: string;
  /** Embaixo do nome: a sede, o lugar na prova, quantos atletas */
  details: string[];
  /** Nula para quem está sem nota */
  score: ReadScore | null;
  /** Lançada por este juiz, mesmo que ainda espere o envio */
  isMine: boolean;
  /** Conferida, com as notas de todos os juízes */
  isConfirmed: boolean;
  isWaiting: boolean;
  /** Chegou ao sistema com a lista aberta: a linha diz, no lugar de "Falta enviar", e não muda de altura */
  isSent?: boolean;
  /** O que este juiz digitou ainda não está no banco, ou só entrou para parte da equipe */
  isUnsaved?: boolean;
  /** Uma frase só, a mais importante */
  note?: string | null;
  /** Chegou com a lista aberta: fica por cima da sede, para a linha não mudar de altura */
  news?: string;
  hasTwoAnswers: boolean;
  /** O que a linha abre. Sem isto ela é só para ler. */
  onOpen?: () => void;
}

interface ScoreRowProps {
  entry: ListedEntry;
  hasNumbers: boolean;
  /** Falso com o evento encerrado: a linha abre só para ler */
  canEdit: boolean;
}

export function ScoreRow({ entry, hasNumbers, canEdit }: ScoreRowProps) {
  const { name, number, details, score, isMine, isConfirmed, isWaiting, isSent, isUnsaved, news, onOpen } = entry;
  const note = entry.note ?? (isSent ? t('Enviada') : null);
  const result = score && (score.situation ?? score.main);
  // Regra sem um resultado claro: tudo o que foi lançado, embaixo do nome
  const lines = [...details, ...(score && !result ? [score.rest] : [])].filter(Boolean);
  const content = (
    <>
      <RowContent
        hasNumbers={hasNumbers}
        number={number}
        result={score && (
          <span className="flex items-center gap-1.5 text-right">
            {isConfirmed && <><CheckCheck aria-hidden className="h-4 w-4 shrink-0 text-green-800" /><span className="sr-only">{t('Conferido:')} </span></>}
            {result && <ResultText {...score} />}
          </span>
        )}
      >
        <span className="block break-words font-semibold leading-snug">{name}</span>
        <span className="grid text-sm leading-snug">
          <span className={cn('col-start-1 row-start-1 min-w-0 text-muted-foreground', news && 'invisible')}>
            {lines.map(line => <span key={line} className="block break-words">{line}</span>)}
          </span>
          {news && <span className="col-start-1 row-start-1 min-w-0 break-words font-medium text-amber-800">{news}</span>}
        </span>
        {(isWaiting || note) && (
          // Deste juiz e ainda na lista de quem falta: acabou de subir
          <span className={cn('flex items-start gap-1 text-sm font-medium leading-snug', (isMine && !score && !isUnsaved) || (isSent && !entry.note) ? 'text-green-800' : 'text-amber-800')}>
            {isWaiting && <Clock aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />}
            <span className="min-w-0 break-words">{isWaiting ? t('Falta enviar') : note}</span>
          </span>
        )}
      </RowContent>
      {!score && onOpen && <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />}
    </>
  );

  const row = 'flex min-h-16 w-full items-center gap-3 px-3 py-2 text-left';
  if (!onOpen) return <li><div className={row}>{content}</div></li>;
  return (
    <li>
      <button
        type="button"
        aria-label={[
          t`${!canEdit ? bit`Ver a nota` : isMine ? bit`Editar a nota` : bit`Dar nota`} de ${name}`, number && t`nº ${number}`, score && describeScore(score),
          isConfirmed && t('conferido'), news, isWaiting ? t('falta enviar') : note,
        ].filter(Boolean).join(', ')}
        className={cn(row, 'h-full transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:bg-accent motion-reduce:transition-none')}
        onClick={event => { if (isMisplacedTap(event)) return; clearSavedNotices(); onOpen(); }}
      >
        {content}
      </button>
    </li>
  );
}
