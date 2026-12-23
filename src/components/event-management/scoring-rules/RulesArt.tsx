import type { ReactNode } from 'react';
import { ChessPreview } from '@/components/venue/ChessHall';
import { LanePreview } from '@/components/venue/LaneBoard';
import { AttemptsPreview } from '@/components/venue/MarksVenue';
import { SeriesSheet } from '@/components/venue/SeriesSheet';
import { VenueMini } from '@/components/venue/VenueMini';
import type { TemplateAnswers, TemplateKind } from '@/lib/scoringTemplates';
import type { AttemptVenue, RoundVenue } from '@/lib/venues';

type DrawRules = (answers: TemplateAnswers) => ReactNode;

const drawPlace: DrawRules = ({ venue }) => <VenueMini venue={venue} isWide className="h-24 w-full rounded-lg" />;

/** O desenho pronto de cada jeito de ganhar, com o que foi respondido */
const DRAWINGS: Record<TemplateKind, DrawRules> = {
  race: answers => answers.start === 'lanes'
    ? <div className="flex h-36 flex-col justify-center"><LanePreview place={answers.venue === 'pool' ? 'pool' : 'track'} lanes={answers.lanes} /></div>
    : drawPlace(answers),
  attempts: ({ venue, attempts, extraAttempts }) => <AttemptsPreview place={venue as AttemptVenue | null} attempts={Math.min(6, attempts + extraAttempts)} />,
  rounds: ({ venue, rounds, shots }) => <SeriesSheet venue={venue as RoundVenue | null} rounds={rounds} shots={shots} />,
  criteria: drawPlace,
  games: drawPlace,
  chess: ({ boards }) => <div className="flex h-40 flex-col justify-center"><ChessPreview boards={boards || 10} /></div>,
};

/** Como a prova ficou, em desenho: na revisão e quando as regras são salvas */
export const RulesArt = ({ answers }: { answers: TemplateAnswers }) => answers.kind && <>{DRAWINGS[answers.kind](answers)}</>;
