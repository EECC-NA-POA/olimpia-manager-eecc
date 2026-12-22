import { ReactNode } from 'react';
import { CreditCard, Trophy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { getPaymentStatusDisplay, isActiveEnrollment, isConfirmedEnrollment } from '@/lib/athleteStatus';
import { cn } from '@/lib/utils';
import { formatToCurrency } from '@/utils/formatters';
import { RegisteredModality } from '@/types/modality';
import { AthletePaymentStatus } from '../hooks/useAthletePaymentStatus';

interface QuickSummaryCardProps {
  /** Vazio para o Público Geral, que não se inscreve em modalidade */
  enrollments?: RegisteredModality[];
  payment: AthletePaymentStatus | null | undefined;
}

const SummaryItem = ({ icon, title, value, children }: {
  icon: ReactNode;
  title: string;
  value: string;
  children?: ReactNode;
}) => (
  <Card className="border-border/50 shadow-sm">
    <CardContent className="space-y-1 p-4">
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        {icon}
        {title}
      </p>
      <p className="text-xl font-bold text-foreground">{value}</p>
      {children}
    </CardContent>
  </Card>
);

const getAmountText = ({ isento, valor }: AthletePaymentStatus) => {
  if (isento) return 'Nada a pagar';
  if (valor === null) return 'A definir';
  return valor > 0 ? formatToCurrency(valor) : 'Gratuito';
};

export function QuickSummaryCard({ enrollments, payment }: QuickSummaryCardProps) {
  const active = enrollments?.filter(enrollment => isActiveEnrollment(enrollment.status)) ?? [];
  const waiting = active.filter(enrollment => !isConfirmedEnrollment(enrollment.status)).length;
  const paymentStatus = getPaymentStatusDisplay(payment?.status_pagamento);

  return (
    <div className={cn('grid gap-3', enrollments && payment && 'grid-cols-2')}>
      {enrollments && (
        <SummaryItem
          icon={<Trophy className="h-4 w-4 shrink-0 text-primary" />}
          title="Modalidades"
          value={String(active.length)}
        >
          {active.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {waiting === 0 ? 'Tudo confirmado' : `${waiting} aguardando confirmação`}
            </p>
          )}
        </SummaryItem>
      )}
      {payment && (
        <SummaryItem
          icon={<CreditCard className="h-4 w-4 shrink-0 text-primary" />}
          title="Pagamento"
          value={getAmountText(payment)}
        >
          {(payment.isento || payment.valor !== 0) && (
            <Badge variant="outline" className={cn('border-transparent', paymentStatus.className)}>
              {paymentStatus.label}
            </Badge>
          )}
        </SummaryItem>
      )}
    </div>
  );
}
