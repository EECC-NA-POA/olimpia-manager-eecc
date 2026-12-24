import type { EventModality } from '@/hooks/useEventModalities';
import type { CampoModelo } from '@/types/dynamicScoring';
import { isWomenOnly } from './gender';
import { joinNames } from './text';
import { countEntrants, countNoun, type PlanText, toSentence } from './planText';
import { getHeatSettings, getScoringFields } from './scoring';
import { getRulesKind, type ModalityHints, suggestAnswers, type TemplateAnswers } from './scoringTemplates';
import { getRaceStart, type RaceStart } from './templates/race';
import { bit, t, tSaved } from '@/i18n/t';

export interface RaceRules {
  modalityId: number;
  modality: ModalityHints;
  fields: CampoModelo[];
}

/** Como larga, só quando a organização respondeu. A regra de antes das perguntas não diz. */
export function getAskedStart(fields: CampoModelo[]): RaceStart | null {
  if (!getScoringFields(fields).some(({ metadados }) => metadados?.modelo === 'race')) return null;
  const { enabled, lanes } = getHeatSettings(fields);
  return lanes > 0 ? 'lanes' : enabled ? 'heats' : 'single';
}

/** Como a prova larga. Sem resposta gravada, vale o nome dela. */
export function getSavedStart(modality: ModalityHints, fields: CampoModelo[]): RaceStart {
  const { enabled, lanes } = getHeatSettings(fields);
  return getAskedStart(fields) ?? (lanes > 0 || suggestAnswers(modality).start === 'lanes' ? 'lanes' : enabled ? 'heats' : 'single');
}

/** Prova de tempo em que todos largam juntos: não há o que montar */
export const isMassStart = ({ modality, fields }: Pick<RaceRules, 'modality' | 'fields'>) =>
  getRulesKind(fields) === 'race' && getSavedStart(modality, fields) === 'single';

/** Prova de tempo em que ninguém tem raia: só estas podem largar juntas */
export function isOpenStart({ modality, fields }: Pick<RaceRules, 'modality' | 'fields'>) {
  const kind = getScoringFields(fields).length > 0 ? getRulesKind(fields) : suggestAnswers(modality).kind;
  return kind === 'race' && getSavedStart(modality, fields) !== 'lanes';
}

const getStartField = ({ fields }: Pick<RaceRules, 'fields'>) => fields.find(({ chave_campo: key }) => key === 'baterias');
const getLinks = (rules: Pick<RaceRules, 'fields'>) => getStartField(rules)?.metadados?.larga_com ?? [];

/**
 * As outras provas que largam na mesma hora que esta. Basta uma das duas dizer, e vale
 * também para quem larga junto com a outra.
 */
export function getStartGroup(modalityId: number, races: RaceRules[]): number[] {
  const open = races.filter(isOpenStart);
  const group = new Set([modalityId]);
  // O conjunto cresce enquanto é percorrido
  for (const id of group) {
    const links = open.filter(race => race.modalityId === id).flatMap(getLinks);
    open.filter(race => links.includes(race.modalityId) || getLinks(race).includes(id)).forEach(race => group.add(race.modalityId));
  }
  return open.map(race => race.modalityId).filter(id => id !== modalityId && group.has(id));
}

/** O mesmo nome e a mesma idade, em outra categoria: quase sempre saem juntos */
export const suggestStartGroup = ({ nome, faixa_etaria }: ModalityHints, races: RaceRules[]): number[] =>
  races.filter(race => isOpenStart(race) && race.modality.nome === nome && race.modality.faixa_etaria === faixa_etaria).map(race => race.modalityId);

/** Das marcadas, as que ainda podem largar junto: o lugar ou a largada podem ter mudado depois */
export const getTogether = <T extends RaceRules>(answers: TemplateAnswers, others: T[]): T[] =>
  answers.kind === 'race' && getRaceStart(answers) !== 'lanes'
    ? others.filter(other => answers.together.includes(other.modalityId) && isOpenStart(other))
    : [];

export interface StartLink {
  /** Linha de `campos_modelo` */
  id: number;
  metadados: CampoModelo['metadados'];
}

const isSameSet = (a: number[], b: number[]) => a.length === b.length && a.every(id => b.includes(id));

/** O que muda nas regras das outras provas quando esta passa a largar só com `together` */
export function getStartLinks(modalityId: number, together: number[], others: RaceRules[]): StartLink[] {
  const group = [modalityId, ...together];
  return others.flatMap(race => {
    const field = getStartField(race);
    if (!field) return [];
    const saved = getLinks(race);
    const links = together.includes(race.modalityId) ? group.filter(id => id !== race.modalityId) : saved.filter(id => !group.includes(id));
    if (isSameSet(saved, links)) return [];
    const { larga_com: _saved, ...others } = field.metadados ?? {};
    return [{ id: field.id, metadados: { ...others, ...(links.length > 0 && { larga_com: links }) } }];
  });
}

type RaceName = Pick<EventModality, 'nome' | 'categoria' | 'faixa_etaria'>;

/** Só o que muda de uma prova para a outra: no mesmo desenho, basta "Masculino" e "Feminino" */
export function nameRaces(races: RaceName[]) {
  const differs = (key: keyof RaceName) => races.some(race => race[key] !== races[0][key]);
  return races.map(race => ({
    name: toSentence([
      differs('nome') && race.nome,
      (differs('categoria') || !differs('nome')) && race.categoria && tSaved(race.categoria).toLowerCase(),
      differs('faixa_etaria') && race.faixa_etaria && tSaved(race.faixa_etaria).toLowerCase(),
    ].filter(Boolean).join(', ') || race.nome),
    isWoman: isWomenOnly(race.categoria),
  }));
}

/** "São 2 ondas: 21 e 21." A diferença entre elas é de no máximo uma pessoa. */
export function describeWaves(count: number, size: number, { turn }: PlanText, isTeam: boolean) {
  const waves = Math.ceil(count / size);
  if (waves === 1) return t`É uma ${turn.one} só: largam todos juntos.`;
  if (size === 1) return t`Contra o relógio: ${isTeam ? bit`uma equipe` : bit`uma pessoa`} de cada vez.`;
  const sizes = Array.from({ length: waves }, (_, index) => Math.floor(count / waves) + (index < count % waves ? 1 : 0));
  const people = sizes[0] === sizes.at(-1) ? countEntrants(sizes[0], isTeam) : t`${sizes.at(-1)} ou ${countEntrants(sizes[0], isTeam)}`;
  return t`São ${countNoun(waves, turn)}${waves < 5 ? bit`: ${joinNames(sizes.map(String))}` : bit`, de ${people}`}.`;
}
