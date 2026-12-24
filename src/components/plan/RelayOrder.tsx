import { useState } from 'react';
import { DndContext } from '@dnd-kit/core';
import { ListOrdered } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Bench } from '@/components/venue/Bench';
import type { LanePlace } from '@/components/venue/LaneBoard';
import { getTeamColors, type PieceData } from '@/components/venue/Piece';
import { RelayBoard } from '@/components/venue/RelayBoard';
import type { Entrant } from '@/hooks/useEntrants';
import type { TeamMember } from '@/lib/api/teams';
import type { HeatPlan } from '@/lib/heats';
import { shortenName } from '@/lib/names';
import { countEntrants } from '@/lib/planText';
import { getLegNames, getLegs, getReserves, isOrderMissing, setLeg } from '@/lib/relay';
import type { BelowProps } from './board';
import { bit, t } from '@/i18n/t';

interface RelayOrderProps extends BelowProps {
  place: LanePlace;
  /** Quantos correm em cada equipe */
  legCount: number;
}

/** Embaixo da montagem: a ordem da equipe que está na mão ou, uma por tela, a das que ainda não têm */
export function RelayOrder({ plan, entrants, handId, canEdit, onChange, place, legCount }: RelayOrderProps) {
  /** As equipes desta passada: a primeira é a que está aberta */
  const [queue, setQueue] = useState<string[]>([]);
  // Sem ninguém em uma raia não há montagem onde guardar a ordem
  if (!plan?.places.length || !canEdit) return null;

  const hand = entrants.find(({ id }) => id === handId);
  const missing = entrants.filter(team => isOrderMissing(team, plan, legCount));
  const short = entrants.filter(team => getLegs(team, plan, legCount).includes(null)).length;
  const team = entrants.find(({ id }) => id === queue[0]);
  const next = entrants.find(({ id }) => id === queue[1]);
  return (
    <>
      {hand || missing.length > 0 ? (
        <Button size="lg" variant="outline" className="h-auto min-h-[var(--tap-field)] w-full whitespace-normal border-primary py-2 text-base text-primary" onClick={() => setQueue(hand ? [hand.id] : missing.map(({ id }) => id))}>
          <ListOrdered className="mr-2 h-5 w-5 shrink-0" />
          {hand ? t`Quem faz cada trecho: ${hand.name}` : t`Falta a ordem de ${countEntrants(missing.length, true)}`}
        </Button>
      ) : <p className="text-center text-sm">{t`${short > 0 ? bit`Falta gente em ${countEntrants(short, true)}` : bit`Toda equipe tem a ordem`}. Para mudar, toque na equipe.`}</p>}
      {team && (
        <RelayDialog
          key={team.id}
          team={team}
          color={getTeamColors(entrants.map(({ branchName }) => branchName))(team.branchName)}
          plan={plan}
          place={place}
          legCount={legCount}
          nextName={next?.name}
          onChange={onChange}
          onNext={() => setQueue(queue.slice(1))}
          onClose={() => setQueue([])}
        />
      )}
    </>
  );
}

interface RelayDialogProps extends Pick<RelayOrderProps, 'onChange' | 'place' | 'legCount'> {
  team: Entrant;
  color: number;
  plan: HeatPlan;
  nextName?: string;
  onNext: () => void;
  onClose: () => void;
}

/** A raia aberta: cada toque em uma pessoa põe ela no próximo trecho livre */
function RelayDialog({ team, color, plan, place, legCount, nextName, onChange, onNext, onClose }: RelayDialogProps) {
  /** Um trecho, ou alguém da reserva quando todos os trechos já têm gente */
  const [picked, setPicked] = useState<number | string | null>(null);
  const legs = getLegs(team, plan, legCount);
  const reserves = getReserves(team, legs);
  const free = legs.indexOf(null);
  const target = typeof picked === 'number' ? picked : free;
  const members = team.members ?? [];
  const names = getLegNames(members);

  const change = (leg: number, member: TeamMember | null) => {
    const ids = setLeg(legs.map(current => current?.athleteId ?? null), leg, member?.athleteId ?? null);
    const message = member ? t`${shortenName(member.name)}: ${leg + 1}º trecho.` : t`${leg + 1}º trecho livre.`;
    onChange({ ...plan, order: { ...plan.order, [team.id]: ids } }, message);
    setPicked(null);
  };
  const pickLeg = (leg: number) => {
    if (picked === leg) return setPicked(null);
    const reserve = reserves.find(({ athleteId }) => athleteId === picked);
    if (reserve) change(leg, reserve);
    else if (typeof picked === 'number' && legs[picked]) change(leg, legs[picked]);
    else if (typeof picked === 'number' && legs[leg]) change(picked, legs[leg]);
    else setPicked(leg);
  };
  const pickReserve = (member: TeamMember) => target === -1
    ? setPicked(picked === member.athleteId ? null : member.athleteId)
    : change(target, member);

  const toPiece = (member: TeamMember): PieceData => ({
    name: names[members.indexOf(member)] ?? shortenName(member.name),
    detail: member.number && t`Nº ${member.number}`,
    color,
    isWoman: member.isWoman,
  });
  const hasTarget = typeof picked === 'string' || (typeof picked === 'number' && !!legs[picked]);
  const help = picked !== null ? hasTarget ? t('Agora toque no trecho.') : t`Quem faz o ${target + 1}º trecho?`
    : free === -1 ? t('Para trocar, toque em uma pessoa e depois no trecho.')
    : reserves.length === 0 ? t`Falta ${legs.filter(leg => !leg).length === 1 ? bit`uma pessoa` : bit`gente`} nesta equipe.`
    : free === 0 ? t('Toque em quem larga.')
    : free === legCount - 1 ? t('Toque em quem chega.')
    : t`Toque em quem faz o ${free + 1}º trecho.`;

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="break-words pr-6">{team.name}</DialogTitle>
          <DialogDescription className="text-base text-foreground" aria-live="polite">{help}</DialogDescription>
        </DialogHeader>
        {/* Contexto próprio: a reserva daqui não pode ser confundida com a espera do tabuleiro de baixo */}
        <DndContext>
          <RelayBoard
            place={place}
            label={t('Quem faz cada trecho')}
            legs={legs.map((member, leg): PieceData => ({
              ...(member && toPiece(member)),
              onPick: () => pickLeg(leg),
              tone: picked === leg ? 'selected' : hasTarget || (picked === null && leg === free && reserves.length > 0) ? 'target' : undefined,
              action: picked === leg ? member ? t('Na sua mão') : t('Esperando a pessoa')
                : hasTarget ? member ? t('Trocar') : t('Pôr aqui')
                : undefined,
            }))}
          >
            <Bench
              title={reserves.length === 0 ? t('Ninguém na reserva') : free === -1 ? t('Reserva') : t('Quem entra?')}
              pose="stand"
              people={reserves.map(member => ({
                ...toPiece(member), id: member.athleteId, onPick: () => pickReserve(member), tone: picked === member.athleteId ? 'selected' : undefined,
              }))}
              dropLabel={t('Tirar do trecho')}
              onDrop={typeof picked === 'number' && legs[picked] ? () => change(picked, null) : undefined}
            />
          </RelayBoard>
        </DndContext>
        <Button size="lg" className="h-auto min-h-[var(--tap-field)] w-full whitespace-normal py-2 text-base" variant={free === -1 || reserves.length === 0 ? 'default' : 'outline'} onClick={nextName ? onNext : onClose}>
          {nextName ? t`Próxima: ${nextName}` : t('Pronto')}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
