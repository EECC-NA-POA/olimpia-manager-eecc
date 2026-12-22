import { ReactNode, useState } from 'react';
import { ChevronDown, Clock, MapPin, MessageCircle, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { cn } from '@/lib/utils';
import { formatDateOnly } from '@/lib/dates';
import { ModalityScheduleItem, formatScheduleTime } from '../hooks/useModalitySchedules';

export interface Representative {
  nome_completo: string;
  telefone?: string;
}

const WEEK_DAYS = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];

const sortKey = ({ dia, dia_semana, horario_inicio }: ModalityScheduleItem) =>
  `${dia ?? ''}|${WEEK_DAYS.indexOf(dia_semana)}|${horario_inicio ?? '99:99'}`;

/** Dias, horários e locais, em ordem */
export function ModalitySchedules({ schedules }: { schedules: ModalityScheduleItem[] }) {
  if (schedules.length === 0) return null;

  return (
    <ul className="space-y-2 text-sm">
      {[...schedules].sort((a, b) => sortKey(a).localeCompare(sortKey(b))).map((schedule, index) => (
        <li key={index} className="space-y-0.5">
          <p className="flex items-start gap-2">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>
              <span className="font-medium">
                {schedule.dia_semana}
                {schedule.dia && `, ${formatDateOnly(schedule.dia, 'dd/MM')}`}
              </span>
              {schedule.horario_inicio && `, ${formatScheduleTime(schedule.horario_inicio, schedule.horario_fim)}`}
            </span>
          </p>
          {schedule.local && (
            <p className="flex items-start gap-2 text-muted-foreground">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{schedule.local}</span>
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

interface ModalityCardProps {
  nome: string;
  tipo: string;
  categoria: string | null;
  badge?: { label: string; className: string };
  schedules: ModalityScheduleItem[];
  representatives: Representative[];
  children?: ReactNode;
}

/** Cartão de uma modalidade, igual em "Minhas inscrições" e em "Modalidades disponíveis" */
export function ModalityCard({ nome, tipo, categoria, badge, schedules, representatives, children }: ModalityCardProps) {
  const [showRepresentatives, setShowRepresentatives] = useState(false);

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border/50 bg-muted/30 p-4">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
          <h3 className="font-semibold text-foreground">{nome}</h3>
          {badge && <Badge variant="outline" className={cn('border-transparent', badge.className)}>{badge.label}</Badge>}
        </div>
        <p className="mt-0.5 text-sm capitalize text-muted-foreground">
          {[tipo, categoria].filter(Boolean).join(', ')}
        </p>
      </div>

      <ModalitySchedules schedules={schedules} />

      <div className="mt-auto flex flex-col gap-2">
        {children}
        {representatives.length > 0 && (
          <Button
            variant="ghost"
            className="w-full text-muted-foreground"
            aria-expanded={showRepresentatives}
            onClick={() => setShowRepresentatives(shown => !shown)}
          >
            <User />
            {representatives.length > 1 ? 'Ver representantes' : 'Ver representante'}
            <ChevronDown className={cn('transition-transform', showRepresentatives && 'rotate-180')} />
          </Button>
        )}
      </div>

      {showRepresentatives && (
        <ul className="space-y-2">
          {representatives.map((representative, index) => (
            <li key={index} className="rounded-md border border-border/50 bg-background p-3">
              <p className="text-sm font-medium text-foreground">{representative.nome_completo}</p>
              {representative.telefone && (
                <Button asChild variant="outline" className="mt-2 w-full text-green-800">
                  <a href={getWhatsAppUrl(representative.telefone)} target="_blank" rel="noopener noreferrer">
                    <MessageCircle />
                    Chamar no WhatsApp
                  </a>
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
