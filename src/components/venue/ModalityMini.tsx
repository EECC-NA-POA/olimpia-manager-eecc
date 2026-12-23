import { type EventModality, isTeamModality } from '@/hooks/useEventModalities';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { CampoModelo } from '@/types/dynamicScoring';
import { VenueMini } from './VenueMini';

interface ModalityMiniProps {
  modality: Pick<EventModality, 'nome' | 'tipo_modalidade' | 'tipo_pontuacao' | 'faixa_etaria'>;
  /** As regras da pontuação, quando já existem: dizem o lugar melhor do que o nome */
  fields?: CampoModelo[];
  className?: string;
}

/** O lugar desta modalidade em miniatura. Em equipe, a corrida e a natação são o revezamento: aparece a troca. */
export function ModalityMini({ modality, fields, className }: ModalityMiniProps) {
  const venue = getModalityVenue(modality, fields);
  const relay = !isTeamModality(modality) ? null : venue === 'track' ? 'relay' : venue === 'pool' ? 'relayPool' : null;
  return <VenueMini venue={relay ?? venue} className={className} />;
}
