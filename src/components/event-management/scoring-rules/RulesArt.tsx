import type { ReactNode } from 'react';
import { BarPreview } from '@/components/venue/BarVenue';
import { ChessPreview } from '@/components/venue/ChessHall';
import { CourtScene } from '@/components/venue/CourtBoard';
import { GamePreview } from '@/components/venue/GamePreview';
import { LanePreview } from '@/components/venue/LaneBoard';
import { AttemptsPreview, type MarkPlace } from '@/components/venue/MarksVenue';
import { RelayPreview } from '@/components/venue/RelayTrack';
import { SeriesSheet } from '@/components/venue/SeriesSheet';
import { StagePanel } from '@/components/venue/StageScene';
import { StartPreview } from '@/components/venue/StartBoard';
import { VenueMini } from '@/components/venue/VenueMini';
import { isTeamModality } from '@/hooks/useEventModalities';
import { isWomenOnly } from '@/lib/gender';
import type { TemplateAnswers, TemplateKind } from '@/lib/scoringTemplates';
import { getTogether, nameRaces } from '@/lib/raceStart';
import { isSport } from '@/lib/sports';
import { getGameRules } from '@/lib/templates/games';
import { getRaceStart } from '@/lib/templates/race';
import { toTargetRules } from '@/lib/templates/rounds';
import { cn } from '@/lib/utils';
import type { CriteriaVenue, HeightVenue, RaceVenue, RoundVenue, Venue } from '@/lib/venues';
import type { ModalityRules } from './useModalityRules';

interface RulesArtProps {
  answers: TemplateAnswers;
  rules: ModalityRules;
  /** As outras modalidades do evento: na corrida, podem largar junto */
  others: ModalityRules[];
  /** Sozinho na tela, e não em cima das respostas da revisão */
  isLarge?: boolean;
}

type DrawRules = (answers: TemplateAnswers, props: RulesArtProps) => ReactNode;

const drawRace: DrawRules = (answers, { rules, others, isLarge }) => {
  const start = getRaceStart(answers);
  if (start !== 'lanes') {
    const races = nameRaces([rules, ...getTogether(answers, others)].map(({ modality }) => modality));
    return <StartPreview venue={answers.venue as RaceVenue | null} isInWaves={start === 'heats'} races={races} />;
  }
  const Preview = isTeamModality(rules.modality) ? RelayPreview : LanePreview;
  return <div className={cn('flex flex-col justify-center', isLarge ? 'max-h-56 lg:max-h-72' : 'h-36')}><Preview place={answers.venue === 'pool' ? 'pool' : 'track'} lanes={answers.lanes} /></div>;
};

interface PlaceArtProps {
  venue: Venue | null;
  modality: ModalityRules['modality'];
  className?: string;
}

/** Só o lugar, quando as regras não cabem em um desenho */
export const PlaceArt = ({ venue, modality, className }: PlaceArtProps) => isSport(venue)
  ? <CourtScene venue={venue} isWoman={isWomenOnly(modality.categoria)} className="rounded-2xl" />
  : <VenueMini venue={venue} isWide className={cn('w-full', className)} />;

/** O desenho pronto de cada jeito de ganhar, com o que foi respondido */
const DRAWINGS: Record<TemplateKind, DrawRules> = {
  race: drawRace,
  attempts: ({ venue, attempts, extraAttempts }, { rules }) => <AttemptsPreview place={venue as MarkPlace | null} attempts={Math.min(6, attempts + extraAttempts)} isWoman={isWomenOnly(rules.modality.categoria)} />,
  height: ({ venue, barStart }, { rules }) => <BarPreview place={venue as HeightVenue | null} bar={barStart} isWoman={isWomenOnly(rules.modality.categoria)} />,
  rounds: ({ venue, ...answers }) => <SeriesSheet {...toTargetRules({ ...answers, venue: venue as RoundVenue | null })} />,
  criteria: ({ venue, panel }) => <StagePanel place={venue as CriteriaVenue | null} panel={panel} />,
  games: (answers, { rules: { modality }, isLarge }) => {
    const rules = getGameRules(answers);
    return rules ? <GamePreview rules={rules} isWoman={isWomenOnly(modality.categoria)} isLarge={isLarge} />
      : <PlaceArt venue={answers.venue} modality={modality} className="h-24 rounded-lg" />;
  },
  chess: ({ boards }) => <div className="flex h-40 flex-col justify-center"><ChessPreview boards={boards || 10} /></div>,
};

/** Como a prova ficou, em desenho: na revisão e quando as regras são salvas */
export const RulesArt = (props: RulesArtProps) => props.answers.kind && <>{DRAWINGS[props.answers.kind](props.answers, props)}</>;
