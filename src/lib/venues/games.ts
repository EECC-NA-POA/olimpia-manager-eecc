import { named, type VenueOption } from './venue';

export type GameVenue =
  | 'volley' | 'beach' | 'futsal' | 'pitch' | 'basket' | 'handball' | 'dodgeball' | 'tug'
  | 'table' | 'paddle' | 'tennis' | 'badminton' | 'peteca' | 'judo' | 'tatami' | 'wrestling'
  | 'chess';

export const gameVenues: VenueOption<GameVenue>[] = [
  named('table', 'Tênis de mesa', /tenis de mesa|ping/),
  named('paddle', 'Beach tennis', /beach ?tenn?is|tenis de (praia|areia)/),
  named('tennis', 'Tênis', /\btenn?is\b/),
  named('badminton', 'Badminton', /badminton/),
  named('peteca', 'Peteca', /peteca/),
  named('judo', 'Judô', /\bjudo/),
  named('tatami', 'Luta no tatame', /[ck]arate|taekwondo|jiu.?jitsu/),
  named('wrestling', 'Luta no círculo', /\bluta(?!.*braco)|wrestling|greco|\bsumo\b/),
  named('beach', 'Vôlei de areia', /futevolei|volei.*(areia|praia)|beach.?vol/),
  named('volley', 'Vôlei', /vol[ei]i/),
  named('futsal', 'Futsal', /futsal|futebol de salao/),
  named('pitch', 'Futebol', /futebol(?!.*(areia|praia|mesa|botao))/),
  named('basket', 'Basquete', /basquet/),
  named('handball', 'Handebol', /handebol/),
  named('dodgeball', 'Queimada', /queimada/),
  named('tug', 'Cabo de guerra', /cabo de guerra/),
  named('chess', 'Xadrez ou dama', /xadrez|\bdamas?\b/),
];
