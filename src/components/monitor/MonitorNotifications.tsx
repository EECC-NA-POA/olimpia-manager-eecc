import { type FormEvent, useRef, useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { ModalityChecklist, type ModalityOption } from '@/components/event-management/ModalityChecklist';
import { submitNotification } from '@/components/notifications/services/createNotificationService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useSaveMutation } from '@/hooks/useSaveMutation';
import type { CreateNotificationData } from '@/types/notifications';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';

interface MonitorNotificationsProps {
  eventId: string;
  userId: string;
  options: ModalityOption[];
}

export function MonitorNotifications({ eventId, userId, options }: MonitorNotificationsProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const isSending = useRef(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [modalityIds, setModalityIds] = useState(() => options.map(({ id }) => id));
  const [showErrors, setShowErrors] = useState(false);
  const send = useSaveMutation({
    save: (data: CreateNotificationData) => submitNotification(data, userId, 'filosofo_monitor'),
    getSuccessText: () => 'Aviso enviado',
    errorText: 'O aviso não foi enviado',
    refresh: queryClient => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  if (options.length === 0) {
    return <EmptyState title="Você não é monitor de nenhuma modalidade" description="O aviso vai para os atletas das modalidades em que você é monitor." />;
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSending.current) return;
    if (!title.trim() || !message.trim() || modalityIds.length === 0) {
      setShowErrors(true);
      scrollToFirstError(formRef.current);
      return;
    }
    isSending.current = true;
    send.mutate({ titulo: title.trim(), mensagem: message.trim(), eventId, destinatarios: [], modalidades: modalityIds }, {
      onSuccess: () => { setTitle(''); setMessage(''); setShowErrors(false); },
      onSettled: () => { isSending.current = false; },
    });
  };

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} className="max-w-2xl space-y-5">
      <p>O aviso chega nas notificações dos atletas das modalidades marcadas.</p>
      <div className="space-y-2">
        <ModalityChecklist legend="Quem recebe?" options={options} selectedIds={modalityIds} onChange={setModalityIds} />
        {showErrors && modalityIds.length === 0 && <p role="alert" data-form-error className="text-sm text-red-700">Marque pelo menos uma modalidade.</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="monitor-notification-title">Título</Label>
        <Input id="monitor-notification-title" placeholder="Ex.: Treino mudou de horário" value={title} onChange={event => setTitle(event.target.value)} aria-invalid={showErrors && !title.trim()} />
        {showErrors && !title.trim() && <p role="alert" className="text-sm text-red-700">Escreva o título.</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="monitor-notification-message">Mensagem</Label>
        <Textarea id="monitor-notification-message" className="text-base" rows={5} value={message} onChange={event => setMessage(event.target.value)} aria-invalid={showErrors && !message.trim()} />
        {showErrors && !message.trim() && <p role="alert" className="text-sm text-red-700">Escreva a mensagem.</p>}
      </div>
      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={send.isPending}>
        {send.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
        Enviar aviso
      </Button>
    </form>
  );
}
