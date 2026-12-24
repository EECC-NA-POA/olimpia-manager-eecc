import { type FormEvent, useRef, useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ActionBar } from '@/components/dashboard/components/ActionBar';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import type { ModalityOption } from '@/components/event-management/ModalityChecklist';
import { Button } from '@/components/ui/button';
import { ToggleList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Label } from '@/components/ui/label';
import { TextField } from '@/components/ui/text-field';
import { Textarea } from '@/components/ui/textarea';
import { useSendNotice } from '@/hooks/useSentNotices';
import { joinNames } from '@/lib/text';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import { type NoticeDraft, readNoticeDraft, writeNoticeDraft } from './noticeDraft';
import { t } from '@/i18n/t';

const EMPTY: NoticeDraft = { title: '', message: '', modalityIds: [] };
/** Até aqui, tocar em cada uma é rápido */
const FEW_OPTIONS = 3;

/** O aviso aparece como texto formatado: "<" escrito pela pessoa não pode virar etiqueta, e cada linha é um parágrafo */
const toHtml = (text: string) =>
  text.trim().split('\n').map(line => {
    const escaped = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<p>${escaped || '<br>'}</p>`;
  }).join('');

interface MonitorNotificationsProps {
  eventId: string;
  userId: string;
  options: ModalityOption[];
}

/** O monitor avisa os atletas das modalidades dele. O que já escreveu fica guardado até enviar. */
export function MonitorNotifications({ eventId, userId, options }: MonitorNotificationsProps) {
  const formRef = useRef<HTMLFormElement>(null);
  /** Dois toques muito rápidos chegam antes de o botão travar, e seriam dois avisos */
  const isSending = useRef(false);
  const [draft, setDraft] = useState(() => readNoticeDraft(userId, eventId) ?? EMPTY);
  const [showErrors, setShowErrors] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const send = useSendNotice(userId, 'filosofo_monitor');

  if (options.length === 0) {
    return <EmptyState title={t('Você não é monitor de nenhuma modalidade')} description={t('O aviso vai para os atletas das modalidades em que você é monitor.')} />;
  }

  const recipients = options.length === 1 ? options : options.filter(({ id }) => draft.modalityIds.includes(id));
  const target = t`os atletas de ${joinNames(recipients.map(({ label }) => label))}`;
  const isAllSelected = recipients.length === options.length;
  const title = draft.title.trim();
  const message = draft.message.trim();

  const change = (part: Partial<NoticeDraft>) => {
    const next = { ...draft, ...part };
    setDraft(next);
    writeNoticeDraft(userId, eventId, next);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (title && message && recipients.length > 0) return setIsAsking(true);
    setShowErrors(true);
    scrollToFirstError(formRef.current);
  };

  const handleSend = () => {
    if (isSending.current) return;
    isSending.current = true;
    send.mutate({ titulo: title, mensagem: toHtml(message), eventId, destinatarios: [], modalidades: recipients.map(({ id }) => id) }, {
      onSuccess: () => {
        setSentTo(target);
        setDraft(EMPTY);
        setShowErrors(false);
        writeNoticeDraft(userId, eventId, null);
      },
      onSettled: () => {
        isSending.current = false;
        setIsAsking(false);
      },
    });
  };

  if (sentTo) {
    return (
      <div role="status" className="mx-auto max-w-md space-y-6 py-6 text-center">
        <div className="space-y-2">
          <CheckCircle2 className="mx-auto h-12 w-12 text-primary" aria-hidden />
          <p className="text-lg font-semibold">{t('Aviso enviado')}</p>
          <p className="break-words">{t`Foi para ${sentTo}.`}</p>
        </div>
        <div className="space-y-2">
          <Button className="min-h-12 w-full text-base" onClick={() => setSentTo(null)}>{t('Escrever outro aviso')}</Button>
          <Button variant="outline" className="min-h-12 w-full text-base" asChild><Link to="/notifications">{t('Ver em Notificações')}</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} className="max-w-2xl space-y-5">
      {options.length === 1 ? <p className="break-words">{t`Vai para ${target}.`}</p> : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <h2 className="font-semibold">{t('Quem recebe?')}</h2>
            {options.length > FEW_OPTIONS && (
              <Button
                type="button"
                variant="ghost"
                className="-mr-3 px-3 text-primary"
                onClick={() => change({ modalityIds: isAllSelected ? [] : options.map(({ id }) => id) })}
              >
                {isAllSelected ? t('Desmarcar todas') : t('Marcar todas')}
              </Button>
            )}
          </div>
          <ToggleList
            label={t('Quem recebe')}
            options={options.map(({ id, label }) => ({ value: `${id}`, label }))}
            selected={recipients.map(({ id }) => `${id}`)}
            onToggle={(value, isOn) => change({
              modalityIds: isOn ? [...draft.modalityIds, Number(value)] : draft.modalityIds.filter(id => id !== Number(value)),
            })}
          />
          {showErrors && recipients.length === 0 && <p role="alert" data-form-error className="text-sm text-red-700">{t('Escolha pelo menos uma modalidade.')}</p>}
        </div>
      )}
      <TextField
        label={t('Título')}
        placeholder={t('Ex.: Treino mudou de horário')}
        value={draft.title}
        onChange={value => change({ title: value })}
        error={showErrors && !title && t('Escreva o título.')}
      />
      <div className="space-y-2">
        <Label htmlFor="monitor-notice-message">{t('Mensagem')}</Label>
        <Textarea
          id="monitor-notice-message"
          className="text-base"
          rows={5}
          value={draft.message}
          onChange={event => change({ message: event.target.value })}
          aria-invalid={showErrors && !message}
        />
        {showErrors && !message && <p role="alert" className="text-sm text-red-700">{t('Escreva a mensagem.')}</p>}
      </div>
      <ActionBar>
        <Button type="submit" className="min-h-12 w-full text-base">
          <Send />
          {t('Enviar aviso')}
        </Button>
      </ActionBar>

      {isAsking && (
        <ConfirmDialog
          title={t('Enviar este aviso?')}
          description={t`Vai para ${target}. Não dá para apagar depois.`}
          confirmLabel={t('Enviar')}
          isSaving={send.isPending}
          onConfirm={handleSend}
          onClose={() => setIsAsking(false)}
        />
      )}
    </form>
  );
}
