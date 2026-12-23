import { CourtMini } from '@/components/venue/CourtMini';
import { SUITS } from '@/components/venue/courts';
import { isWoman } from '@/lib/gender';
import { getGameNoun, ofNoun } from '@/lib/planText';
import { readGameRules } from '@/lib/sports';
import { describeMyGames } from './gamesPlaceText';
import { PlaceCard, PlaceFrame, type PlaceCardProps } from './PlaceCard';

/** Jogos e lutas: o próximo em letra grande, com o lado da pessoa na quadra. O que já foi jogado sai do cartão. */
export function GamesPlaceCard(props: PlaceCardProps) {
  const { modality, fields, team, childName, isWoman: isOwnerWoman } = props.item;
  const rules = readGameRules(fields);
  if (!rules) return <PlaceCard {...props} />;

  const { phrase, lines, next, rival } = describeMyGames(props.item, rules);
  const look = { isWoman: team ? isWoman(modality.categoria) : isOwnerWoman, isPair: !!team && rules.sport.family === 'racket' };
  const me = { ...look, name: team?.name ?? childName?.split(' ')[0] ?? 'Você', tone: 'you' as const, color: next && SUITS[rules.venue]?.[next.side] };
  const other = rival ? { ...look, name: rival, color: 2 } : null;
  return (
    <PlaceFrame {...props} phrase={phrase} note={`${next ? `Pode mudar até a hora ${ofNoun(getGameNoun(rules))}. ` : ''}Escute a chamada.`}>
      {next && <CourtMini venue={rules.venue} sides={next.side === 0 ? [me, other] : [other, me]} label={phrase} />}
      <div className={next && 'pt-3'}>{lines.map((line, index) => <p key={line} className={index === 0 ? 'text-lg font-semibold leading-snug' : 'text-muted-foreground'}>{line}</p>)}</div>
    </PlaceFrame>
  );
}
