import { named, type VenueOption } from './venue';

/** `field` e `desk`: o jogo que não está na lista, em uma quadra ou em uma mesa sem as marcas de esporte nenhum */
export type GameVenue =
  | 'volley' | 'beach' | 'futsal' | 'pitch' | 'beachSoccer' | 'basket' | 'handball' | 'dodgeball' | 'bocce' | 'tug' | 'field'
  | 'table' | 'paddle' | 'tennis' | 'badminton' | 'peteca' | 'snooker' | 'domino' | 'cards' | 'judo' | 'tatami' | 'wrestling' | 'arm' | 'desk'
  | 'chess';

export const gameVenues: VenueOption<GameVenue>[] = [
  named('table', 'Tênis de mesa', /tenis de mesa|ping/),
  named('paddle', 'Beach tennis', /beach ?tenn?is|tenis de (praia|areia)/),
  named('tennis', 'Tênis', /\btenn?is\b/),
  named('badminton', 'Badminton', /badminton/),
  named('peteca', 'Peteca', /peteca/),
  named('snooker', 'Sinuca', /sinuca|bilhar|snooker/),
  named('domino', 'Dominó', /domino/),
  named('cards', 'Truco ou cartas', /truco|canastra|\bburaco\b|baralho|\bcartas\b|\bescova\b|\btranca\b|\bpontinho\b/),
  named('judo', 'Judô', /\bjudo/),
  named('tatami', 'Luta no tatame', /[ck]arate|taekwondo|jiu.?jitsu/),
  named('wrestling', 'Luta no círculo', /\bluta(?!.*braco)|wrestling|greco|\bsumo\b/),
  named('arm', 'Queda de braço', /(queda|quebra|luta|disputa).de.braco|braco.de.ferro/),
  named('beach', 'Vôlei de areia', /futevolei|volei.*(areia|praia)|beach.?vol/),
  named('volley', 'Vôlei', /vol[ei]i/),
  named('futsal', 'Futsal', /futsal|futebol de salao/),
  named('pitch', 'Futebol', /futebol(?!.*(areia|praia|mesa|botao))/),
  named('beachSoccer', 'Futebol de areia', /futebol.*(areia|praia)|beach.?soccer/),
  named('basket', 'Basquete', /basquet/),
  named('handball', 'Handebol', /handebol/),
  named('dodgeball', 'Queimada', /queimada/),
  named('bocce', 'Bocha', /bocha/),
  named('tug', 'Cabo de guerra', /cabo.de.guerra/),
  named('field', 'Outro, na quadra', /rugb[iy]|hoquei(?!.*mesa)/),
  named('desk', 'Outro, na mesa', /pebolim|\btoto\b|(futebol|hoquei).*(mesa|botao)/),
  named('chess', 'Xadrez ou dama', /xadrez|^damas?\b/),
];
