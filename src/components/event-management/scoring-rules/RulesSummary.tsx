import type { CampoModelo } from '@/types/dynamicScoring';
import { formatBar, getHeightField } from '@/lib/heights';
import { getCalculation } from '@/lib/scoring';
import { countEntrants, countNoun, getGameNoun, getPlanText } from '@/lib/planText';
import { getAskedStart } from '@/lib/raceStart';
import { getWinnerText, LANE } from '@/lib/rulesText';
import { type ModelForm, toForm } from '@/lib/scoringModelForm';
import { getRulesKind, getSavedVenue } from '@/lib/scoringTemplates';
import { describeFormat, type GameRules, readGameRules } from '@/lib/sports';
import { getTargetWords, readTargetRules } from '@/lib/targets';
import { keepNumbersTogether } from '@/lib/text';
import type { RoundVenue } from '@/lib/venues';
import { bit, t, tAs, tSaved } from '@/i18n/t';

const CALCULATIONS = { maior: t('vale a melhor'), soma: t('o sistema soma'), media: t('o sistema faz a média') };

const getHeatsText = ({ usesHeats, lanes, allowsFinal }: ModelForm, fields: CampoModelo[]) => usesHeats
  ? [tAs('modo')`Em ${getPlanText(fields).turn.many}`, lanes && tAs('quantidade')`até ${countNoun(Number(lanes), LANE)}`, allowsFinal && t('com final')].filter(Boolean).join(', ')
  : getAskedStart(fields) === 'single' && t('Todos largam juntos');

/** "1ª tentativa, 2ª tentativa..." vira "1ª a 6ª tentativa" */
function joinLabels(labels: string[]) {
  const numbered = labels.map(label => label.match(/^(\d+(?:ª|\.[ªº]|st|nd|rd|th)) (\S+)/));
  if (labels.length < 2 || numbered.some(match => !match || match[2] !== numbered[0]![2])) return labels.join(', ');
  return t`${numbered[0]![1]} a ${numbered.at(-1)![1]} ${numbered[0]![2]}`;
}

/** "3 alvos, com 4 pessoas em cada um" */
function getTargetsText(fields: CampoModelo[]) {
  const { targets, perTarget, venue, shots } = readTargetRules(fields, (getSavedVenue(fields) as RoundVenue | undefined) ?? null);
  const { place } = getTargetWords(venue, shots);
  return t`${countNoun(targets, place)}, com ${countEntrants(perTarget, false)} em cada ${place.isMasculine ? bit`um` : bit`uma`}`;
}

function GameSummary({ rules }: { rules: GameRules }) {
  const { moves, points: [win, draw] } = rules.sport;
  return (
    <span className="block space-y-1">
      <span className="block font-medium">{t`Ganha quem vence mais ${getGameNoun(rules).many}`}</span>
      {!moves && <span className="block text-sm text-muted-foreground">{describeFormat(rules)}</span>}
      <span className="block text-sm text-muted-foreground">
        {t`${draw > 0 && bit`Vitória vale ${win} pontos e empate vale ${draw}. `}Com grupos, passam os 2 primeiros de cada um.`}
      </span>
    </span>
  );
}

export function RulesSummary({ fields }: { fields: CampoModelo[] }) {
  const game = readGameRules(fields);
  if (game) return <GameSummary rules={game} />;
  const form = toForm(fields);
  const heats = getRulesKind(fields) === 'rounds' ? getTargetsText(fields) : getHeatsText(form, fields);
  const calculation = getCalculation(fields);
  const partKeys = calculation?.parts.map(({ chave_campo: key }) => key) ?? [];
  const typed = form.fields.filter(({ source }) => !calculation || ![calculation.result.chave_campo, ...partKeys].includes(source?.chave_campo ?? ''));
  const bar = getHeightField(fields)?.metadados?.barra;
  const labels = [
    ...(calculation ? [`${joinLabels(calculation.parts.map(({ rotulo_campo: label }) => tSaved(label)))} (${CALCULATIONS[calculation.type]})`] : []),
    ...typed.map(({ label }) => tSaved(label)),
  ];
  return (
    <span className="block space-y-1">
      <span className="block font-medium">{getWinnerText(fields)}</span>
      {heats && <span className="block text-sm text-muted-foreground">{keepNumbersTogether(heats)}</span>}
      <span className="block break-words text-sm text-muted-foreground">
        {keepNumbersTogether(bar ? t`A barra começa em ${formatBar(bar.inicio)} e sobe de ${bar.sobe} em ${bar.sobe} cm. Três erros seguidos e a pessoa sai.`
          : getRulesKind(fields) === 'chess' ? t('O juiz toca em quem ganhou. Vitória vale 1 ponto, empate meio e folga 1.')
          : t`O juiz preenche: ${labels.join(', ')}`)}
      </span>
    </span>
  );
}
