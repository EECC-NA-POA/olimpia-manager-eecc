import { type Lane, LaneBoard } from '@/components/venue/LaneBoard';
import type { PieceData } from '@/components/venue/Piece';
import { RelayLegs, RelayTrack } from '@/components/venue/RelayTrack';
import type { Race } from '@/hooks/useRace';
import { getLaneSeats } from '@/lib/heats';
import { keepTeamLetter } from '@/lib/names';
import type { RacePerson } from '@/lib/race';
import { t } from '@/i18n/t';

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
  /** Antes da largada, o juiz confere na raia quem corre cada trecho */
  const isRelay = isRacing === false && people.some(({ id }) => race.getOrder(id));
  const lanes = seats.map(({ lane: number, person }): Lane => {
    if (!person) return { number, onPick: onPickFree && number ? () => onPickFree(number) : undefined };
    const entrant = race.getEntrant(person.id);
    const piece = getPiece(person);
    const order = isRelay && race.getOrder(person.id);
    return {
      number,
      // Sem nada embaixo, o nome inteiro da equipe ocupa as duas linhas
      name: race.isTeam && !order && !piece.result && !piece.detail ? keepTeamLetter(race.getName(person.id)) : race.getShortName(person.id),
      detail: order ? <RelayLegs names={order} /> : race.isTeam ? undefined : [entrant?.number && t`Nº ${entrant.number}`, entrant?.branchName].filter(Boolean).join(', '),
      color: race.getColor(person.id),
      isWoman: entrant?.isWoman,
      ...piece,
    };
  });
  if (isRelay) return <RelayTrack place={race.place} label={label} lanes={lanes} legCount={race.teamSize} />;
  return <LaneBoard place={race.place} label={label} lanes={lanes} isRacing={isRacing} />;
}
