import type { EventModality } from '@/hooks/useEventModalities';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { CampoModelo } from '@/types/dynamicScoring';
import { VenueMini } from './VenueMini';

interface ModalityMiniProps {
  modality: Pick<EventModality, 'nome' | 'tipo_pontuacao' | 'faixa_etaria'>;
  /** As regras da pontuação, quando já existem: dizem o lugar melhor do que o nome */
  fields?: CampoModelo[];
  className?: string;
}

/** O lugar desta modalidade em miniatura */
export const ModalityMini = ({ modality, fields, className }: ModalityMiniProps) =>
  <VenueMini venue={getModalityVenue(modality, fields)} className={className} />;
