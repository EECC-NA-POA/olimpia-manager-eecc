
import React, { useEffect, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { format, differenceInHours, differenceInDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { sanitizeHtml } from '@/lib/security/htmlSanitizer';
import { useMarkAsRead } from '@/hooks/useMarkAsRead';
import type { Notification } from '@/types/notifications';

interface NotificationDetailDialogProps {
  notification: Notification | null;
  userId: string;
  isOpen: boolean;
  onClose: () => void;
}

// Função para calcular tempo relativo mais preciso
function getTimeAgo(date: string): string {
  const notificationDate = new Date(date);
  const now = new Date();
  
  const hoursAgo = differenceInHours(now, notificationDate);
  const daysAgo = differenceInDays(now, notificationDate);
  
  if (hoursAgo < 1) {
    return 'há poucos minutos';
  } else if (hoursAgo < 24) {
    return `há ${hoursAgo} hora${hoursAgo > 1 ? 's' : ''}`;
  } else if (daysAgo === 1) {
    return 'há 1 dia';
  } else {
    return `há ${daysAgo} dias`;
  }
}

export function NotificationDetailDialog({ 
  notification, 
  userId, 
  isOpen, 
  onClose 
}: NotificationDetailDialogProps) {
  const markAsReadMutation = useMarkAsRead();
  const hasMarkedAsRead = useRef<Set<string>>(new Set());

  // Marcar como lida quando o dialog abrir
  useEffect(() => {
    if (isOpen && notification && userId && !notification.lida && !hasMarkedAsRead.current.has(notification.id)) {
      // Marcar que já tentamos para esta notificação
      hasMarkedAsRead.current.add(notification.id);
      
      markAsReadMutation.mutate({
        notificationId: notification.id,
        userId: userId
      });
    }
  }, [isOpen, notification?.id, userId, notification?.lida, markAsReadMutation]);

  // Reset quando o dialog fechar
  useEffect(() => {
    if (!isOpen) {
      hasMarkedAsRead.current.clear();
    }
  }, [isOpen]);

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      onClose();
    }
  };

  if (!notification) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-left">
            {notification.titulo}
          </DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
                <span>Por: {notification.autor_nome}</span>
                <Badge variant={notification.tipo_autor === 'organizador' ? 'default' : 'secondary'}>
                  {notification.tipo_autor === 'organizador' ? 'Organizador' : 'Representante'}
                </Badge>
                <span>•</span>
                <span>
                  {getTimeAgo(notification.criado_em)} ({format(new Date(notification.criado_em), 'dd/MM/yyyy', { locale: ptBR })})
                </span>
              </div>
              
              <div 
                className="ql-editor !h-auto !overflow-visible !p-0 text-left text-base text-foreground"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(notification.mensagem) }}
              />
            </div>
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}
