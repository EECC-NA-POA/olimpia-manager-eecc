import { named, type VenueOption } from './venue';
import { t } from '@/i18n/t';

/** `field` e `desk`: o jogo que não está na lista, em uma quadra ou em uma mesa sem as marcas de esporte nenhum */
export type GameVenue =
  | 'volley' | 'beach' | 'futsal' | 'pitch' | 'beachSoccer' | 'basket' | 'handball' | 'dodgeball' | 'bocce' | 'tug' | 'field'
  | 'table' | 'paddle' | 'tennis' | 'badminton' | 'peteca' | 'snooker' | 'domino' | 'cards' | 'judo' | 'tatami' | 'wrestling' | 'arm' | 'desk'
  | 'chess';

export const gameVenues: VenueOption<GameVenue>[] = [
  named('table', t('Tênis de mesa'), /tenis de mesa|ping/),
  named('paddle', t('Beach tennis'), /beach ?tenn?is|tenis de (praia|areia)/),
  named('tennis', t('Tênis'), /\btenn?is\b/),
  named('badminton', t('Badminton'), /badminton/),
  named('peteca', t('Peteca'), /peteca/),
  named('snooker', t('Sinuca'), /sinuca|bilhar|snooker/),
  named('domino', t('Dominó'), /domino/),
  named('cards', t('Truco ou cartas'), /truco|canastra|\bburaco\b|baralho|\bcartas\b|\bescova\b|\btranca\b|\bpontinho\b/),
  named('judo', t('Judô'), /\bjudo/),
  named('tatami', t('Luta no tatame'), /[ck]arate|taekwondo|jiu.?jitsu/),
  named('wrestling', t('Luta no círculo'), /\bluta(?!.*braco)|wrestling|greco|\bsumo\b/),
  named('arm', t('Queda de braço'), /(queda|quebra|luta|disputa).de.braco|braco.de.ferro/),
  named('beach', t('Vôlei de areia'), /futevolei|volei.*(areia|praia)|beach.?vol/),
  named('volley', t('Vôlei'), /vol[ei]i/),
  named('futsal', t('Futsal'), /futsal|futebol de salao/),
  named('pitch', t('Futebol'), /futebol(?!.*(areia|praia|mesa|botao))/),
  named('beachSoccer', t('Futebol de areia'), /futebol.*(areia|praia)|beach.?soccer/),
  named('basket', t('Basquete'), /basquet/),
  named('handball', t('Handebol'), /handebol/),
  named('dodgeball', t('Queimada'), /queimada/),
  named('bocce', t('Bocha'), /bocha/),
  named('tug', t('Cabo de guerra'), /cabo.de.guerra/),
  named('field', t('Outro, na quadra'), /rugb[iy]|hoquei(?!.*mesa)/),
  named('desk', t('Outro, na mesa'), /pebolim|\btoto\b|(futebol|hoquei).*(mesa|botao)/),
  named('chess', t('Xadrez ou dama'), /xadrez|^damas?\b/),
];
