import { useState } from 'react';
import { BranchChecklist } from '@/components/BranchChecklist';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { ChoiceList } from '@/components/ui/choice-list';
import { QuestionDialog } from '@/components/ui/question-dialog';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { TextField } from '@/components/ui/text-field';
import { useEventBranches } from '@/hooks/useEventBranches';
import { useSendNotice } from '@/hooks/useSentNotices';
import { joinNames } from '@/lib/text';
import { bit, t } from '@/i18n/t';

type Question = 'recipients' | 'branches' | 'message';

const TITLES: Record<Question, string> = {
  recipients: t('Quem recebe?'),
  branches: t('Quais sedes recebem?'),
  message: t('O que você quer avisar?'),
};

/** O editor devolve etiquetas mesmo quando a pessoa só deu espaço ou apertou Enter */
const hasText = (html: string) => !!new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim();

interface NoticeDialogProps {
  eventId: string;
  userId: string;
  /** Sedes da delegação: o aviso vai para todas elas. Sem ela, quem escreve escolhe. */
  filialIds?: string[];
  onClose: () => void;
}

export function NoticeDialog({ eventId, userId, filialIds, onClose }: NoticeDialogProps) {
  const branches = useEventBranches(eventId);
  const send = useSendNotice(userId, filialIds ? 'representante_delegacao' : 'organizador');
  /** Perguntas já abertas: "Voltar" desfaz uma de cada vez */
  const [path, setPath] = useState<Question[]>([filialIds ? 'message' : 'recipients']);
  const [branchIds, setBranchIds] = useState<string[]>(filialIds ?? []);
  const [isForAll, setIsForAll] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const question = path.at(-1)!;
  const goTo = (next: Question) => {
    setShowErrors(false);
    setPath([...path, next]);
  };

  const names = branchIds.map(id => branches.data?.find(branch => branch.id === id)?.nome);
  const countText = branchIds.length === 1 ? t('1 sede') : t`${branchIds.length} sedes`;
  const getTarget = () => {
    if (isForAll) return t('todas as sedes');
    return names.length <= 2 && names.every(Boolean) ? joinNames(names as string[]) : countText;
  };
  const getDescription = () => {
    if (question !== 'message') return undefined;
    if (!filialIds) return t`Vai para ${getTarget()}.`;
    return branchIds.length === 1 ? t`Vai para a sua sede${names[0] ? bit`: ${names[0]}` : bit``}.` : t`Vai para as ${countText} da sua delegação.`;
  };

  const handleSubmit = () => {
    if (question === 'branches') {
      if (branchIds.length === 0) setShowErrors(true);
      else goTo('message');
      return;
    }
    if (!title.trim() || !hasText(message)) setShowErrors(true);
    else {
      send.mutate(
        { titulo: title.trim(), mensagem: message, eventId, destinatarios: isForAll ? ['all'] : branchIds },
        { onSuccess: onClose }
      );
    }
  };

  return (
    <QuestionDialog
      title={TITLES[question]}
      description={getDescription()}
      step={path.length - 1}
      onBack={() => { setShowErrors(false); setPath(path.slice(0, -1)); }}
      onClose={onClose}
      isDirty={!!title.trim() || hasText(message) || (!filialIds && branchIds.length > 0)}
      isSaving={send.isPending}
      submitLabel={question === 'recipients' ? undefined : question === 'branches' ? t('Continuar') : t`Enviar para ${branchIds.length > 1 && !isForAll ? countText : getTarget()}`}
      onSubmit={handleSubmit}
    >
      {question === 'recipients' && (
        <ChoiceList<'all' | 'pick'>
          label={t('Quem recebe')}
          value={null}
          choices={[
            { value: 'all', label: t('Todas as sedes'), hint: branches.data && (branches.data.length === 1 ? t('1 sede') : t`${branches.data.length} sedes`) },
            { value: 'pick', label: t('Escolher sedes') },
          ]}
          onPick={value => {
            setIsForAll(value === 'all');
            goTo(value === 'all' ? 'message' : 'branches');
          }}
        />
      )}

      {question === 'branches' && (
        <QuerySection query={branches} errorMessage={t('Não foi possível carregar as sedes')}>
          {data => (
            <>
              <p className="text-sm font-medium" aria-live="polite">
                {branchIds.length === 1 ? t('1 sede marcada') : t`${branchIds.length} sedes marcadas`}
              </p>
              <BranchChecklist branches={data} selectedIds={branchIds} initialState={data[0]?.estado} onChange={setBranchIds} />
              {showErrors && branchIds.length === 0 && <p role="alert" data-form-error className="text-sm text-red-700">{t('Escolha pelo menos uma sede.')}</p>}
            </>
          )}
        </QuerySection>
      )}

      {question === 'message' && (
        <>
          <TextField
            data-autofocus
            label={t('Título')}
            placeholder={t('Ex.: Treino mudou de horário')}
            value={title}
            onChange={setTitle}
            error={showErrors && !title.trim() && t('Escreva o título.')}
          />
          <div className="space-y-2">
            <p className="text-sm font-medium">{t('Mensagem')}</p>
            <RichTextEditor label={t('Mensagem')} value={message} onChange={setMessage} placeholder={t('Ex.: O ônibus sai às 7h em frente à sede.')} />
            {showErrors && !hasText(message) && <p role="alert" data-form-error className="text-sm text-red-700">{t('Escreva a mensagem.')}</p>}
          </div>
        </>
      )}
    </QuestionDialog>
  );
}
