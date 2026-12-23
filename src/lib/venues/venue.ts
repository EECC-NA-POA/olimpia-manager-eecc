/** Um lugar em que a prova pode acontecer, com o seu desenho em `src/components/venue/` */
export interface VenueOption<Name extends string> {
  venue: Name;
  label: string;
  /** `name`: o nome da modalidade, sem acento e em minúsculas */
  isIn: (name: string) => boolean;
}

export const named = <Name extends string>(venue: Name, label: string, pattern: RegExp): VenueOption<Name> =>
  ({ venue, label, isIn: name => pattern.test(name) });
