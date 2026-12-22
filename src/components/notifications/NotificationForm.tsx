
import React, { useState } from 'react';
import { NotificationFormFields } from './components/NotificationFormFields';
import { DelegationInfoMessage } from './components/DelegationInfoMessage';
import { useNotificationForm } from './hooks/useNotificationForm';
import { validateNotificationForm } from './utils/validation';
import { submitNotification } from './services/notificationService';
import { toast } from "sonner";
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import type { NotificationAuthorType } from '@/types/notifications';

interface NotificationFormProps {
  eventId: string;
  userId: string;
  userBranchIds?: string[];
  onSuccess: () => void;
  isRepresentanteDelegacao?: boolean;
  isOrganizer?: boolean;
}

export function NotificationForm({
  eventId,
  userId,
  userBranchIds,
  onSuccess,
  isRepresentanteDelegacao = false,
  isOrganizer = false
}: NotificationFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    titulo,
    setTitulo,
    mensagem,
    setMensagem,
    selectedBranches,
    setSelectedBranches,
    resetForm
  } = useNotificationForm(userBranchIds, isOrganizer);

  const tipoAutor: NotificationAuthorType = isOrganizer ? 'organizador' : 'representante_delegacao';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const isValid = validateNotificationForm(titulo, mensagem, selectedBranches);

    if (!isValid) return;

    setIsSubmitting(true);

    try {
      await submitNotification(
        {
          titulo,
          mensagem,
          eventId,
          destinatarios: selectedBranches
        },
        userId,
        tipoAutor
      );

      toast.success('Notificação enviada');
      resetForm();
      onSuccess();
    } catch (error) {
      console.error('Error creating notification:', error);
      toast.error('A notificação não foi enviada', { description: getActionErrorDescription(error) });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 overflow-y-auto flex-1 pr-1">
      <NotificationFormFields
        eventId={eventId}
        titulo={titulo}
        setTitulo={setTitulo}
        mensagem={mensagem}
        setMensagem={setMensagem}
        selectedBranches={selectedBranches}
        setSelectedBranches={setSelectedBranches}
        isSubmitting={isSubmitting}
        isOrganizer={isOrganizer}
        userBranchIds={userBranchIds}
      />

      <DelegationInfoMessage isRepresentanteDelegacao={isRepresentanteDelegacao} />
    </form>
  );
}
