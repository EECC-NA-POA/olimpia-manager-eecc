import type { CampoModelo } from '@/types/dynamicScoring';
import { formatBar, getHeightField } from '@/lib/heights';
import { getCalculation } from '@/lib/scoring';
import { countEntrants, countNoun, getPlanText, type PlanText } from '@/lib/planText';
import { type ModelForm, toForm } from '@/lib/scoringModelForm';
import { getRulesKind, getSavedVenue } from '@/lib/scoringTemplates';
import { describeFormat, type GameRules, readGameRules } from '@/lib/sports';
import { getTargetWords, readTargetRules } from '@/lib/targets';
import type { RoundVenue } from '@/lib/venues';

const CALCULATIONS = { maior: 'vale a melhor', soma: 'o sistema soma', media: 'o sistema faz a média' };

const getWinnerText = ({ resultType, lowerWins }: ModelForm) =>
  resultType === 'tempo' ? 'Ganha o menor tempo'
    : resultType === 'distancia' ? 'Ganha a maior distância'
    : `Ganha quem faz ${lowerWins ? 'menos' : 'mais'} pontos`;

const getHeatsText = ({ usesHeats, lanes, allowsFinal }: ModelForm, { turn }: PlanText) =>
  usesHeats && [`Em ${turn.many}`, lanes && `até ${lanes} raias`, allowsFinal && 'com final'].filter(Boolean).join(', ');

/** "1ª tentativa, 2ª tentativa..." vira "1ª a 6ª tentativa" */
function joinLabels(labels: string[]) {
  const numbered = labels.map(label => label.match(/^(\d+ª) (\S+)/));
  if (labels.length < 2 || numbered.some(match => !match || match[2] !== numbered[0]![2])) return labels.join(', ');
  return `${numbered[0]![1]} a ${numbered.at(-1)![1]} ${numbered[0]![2]}`;
}

/** "3 alvos, com 4 pessoas em cada um" */
function getTargetsText(fields: CampoModelo[]) {
  const { targets, perTarget, venue, shots } = readTargetRules(fields, (getSavedVenue(fields) as RoundVenue | undefined) ?? null);
  const { place } = getTargetWords(venue, shots);
  return `${countNoun(targets, place)}, com ${countEntrants(perTarget, false)} em cada ${place.isMasculine ? 'um' : 'uma'}`;
}

function GameSummary({ rules }: { rules: GameRules }) {
  const { family, points: [win, draw] } = rules.sport;
  return (
    <span className="block space-y-1">
      <span className="block font-medium">Ganha quem vence mais {family === 'fight' ? 'lutas' : 'jogos'}</span>
      {family !== 'fight' && <span className="block text-sm text-muted-foreground">{describeFormat(rules)}</span>}
      <span className="block text-sm text-muted-foreground">
        {draw > 0 && `Vitória vale ${win} pontos e empate vale ${draw}. `}Com grupos, passam os 2 primeiros de cada um.
      </span>
    </span>
  );
}

export function RulesSummary({ fields }: { fields: CampoModelo[] }) {
  const game = readGameRules(fields);
  if (game) return <GameSummary rules={game} />;
  const form = toForm(fields);
  const heats = getRulesKind(fields) === 'rounds' ? getTargetsText(fields) : getHeatsText(form, getPlanText(fields));
  const calculation = getCalculation(fields);
  const partKeys = calculation?.parts.map(({ chave_campo: key }) => key) ?? [];
  const typed = form.fields.filter(({ source }) => !calculation || ![calculation.result.chave_campo, ...partKeys].includes(source?.chave_campo ?? ''));
  const bar = getHeightField(fields)?.metadados?.barra;
  const labels = [
    ...(calculation ? [`${joinLabels(calculation.parts.map(({ rotulo_campo: label }) => label))} (${CALCULATIONS[calculation.type]})`] : []),
    ...typed.map(({ label }) => label),
  ];
  return (
    <span className="block space-y-1">
      <span className="block font-medium">{bar ? 'Ganha quem passa a barra mais alta' : getWinnerText(form)}</span>
      {heats && <span className="block text-sm text-muted-foreground">{heats}</span>}
      <span className="block break-words text-sm text-muted-foreground">
        {bar ? `A barra começa em ${formatBar(bar.inicio)} e sobe de ${bar.sobe} em ${bar.sobe} cm. Três erros seguidos e a pessoa sai.`
          : getRulesKind(fields) === 'chess' ? 'O juiz toca em quem ganhou. Vitória vale 1 ponto, empate meio e folga 1.'
          : `O juiz preenche: ${labels.join(', ')}`}
      </span>
    </span>
  );
}
