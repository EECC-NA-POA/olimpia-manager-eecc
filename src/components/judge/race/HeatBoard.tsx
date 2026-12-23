import { type Lane, LaneBoard } from '@/components/venue/LaneBoard';
import type { PieceData } from '@/components/venue/Piece';
import type { Race } from '@/hooks/useRace';
import { getLaneSeats } from '@/lib/heats';
import type { RacePerson } from '@/lib/race';

interface HeatBoardProps {
  race: Race;
  label: string;
  people: RacePerson[];
  /** Nulo: todas. Senão, só a raia deste juiz e quem está sem raia. */
  lane: number | null;
  isRacing?: boolean;
  /** O que muda de uma tela para outra: o tempo, o selo, o toque */
  getPiece: (person: RacePerson) => PieceData;
  onPickFree?: (lane: number) => void;
}

/** O desenho da bateria para o juiz: a raia inteira é o botão */
export function HeatBoard({ race, label, people, lane, isRacing, getPiece, onPickFree }: HeatBoardProps) {
  // Prova sem montagem, já com nomes: raias vazias só empurrariam a lista para baixo
  const showsFree = !!onPickFree || people.length === 0 || people.some(person => person.lane !== null);
  const seats = getLaneSeats(people, Math.max(race.size, lane ?? 0))
    .filter(seat => (seat.person || showsFree) && (!lane || seat.lane === null || seat.lane === lane));
  const lanes = seats.map(({ lane: number, person }): Lane => {
    if (!person) return { number, onPick: onPickFree && number ? () => onPickFree(number) : undefined };
    const entrant = race.getEntrant(person.id);
    const piece = getPiece(person);
    return {
      number,
      // Sem nada embaixo, o nome inteiro da equipe ocupa as duas linhas
      name: race.isTeam && !piece.result && !piece.detail ? race.getName(person.id) : race.getShortName(person.id),
      detail: race.isTeam ? undefined : [entrant?.number && `Nº ${entrant.number}`, entrant?.branchName].filter(Boolean).join(', '),
      color: race.getColor(person.id),
      isWoman: entrant?.isWoman,
      ...piece,
    };
  });
  return <LaneBoard place={race.place} label={label} lanes={lanes} isRacing={isRacing} />;
}
