import { named, type VenueOption } from './venue';

export type GameVenue = 'volley' | 'beach' | 'futsal' | 'pitch' | 'table' | 'chess';

export const gameVenues: VenueOption<GameVenue>[] = [
  named('table', 'Tênis de mesa', /tenis de mesa|ping/),
  named('beach', 'Vôlei de areia', /futevolei|volei.*(areia|praia)/),
  named('volley', 'Vôlei', /vol[ei]i/),
  named('futsal', 'Futsal', /futsal/),
  named('pitch', 'Futebol', /futebol(?!.*(areia|praia|mesa|botao))/),
  named('chess', 'Xadrez ou dama', /xadrez|\bdamas?\b/),
];
