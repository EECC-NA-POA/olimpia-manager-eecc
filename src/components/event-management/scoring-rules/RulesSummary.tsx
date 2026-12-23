import type { CampoModelo } from '@/types/dynamicScoring';
import { getGameNoun } from '@/lib/planText';
import { getCalculation } from '@/lib/scoring';
import { type ModelForm, toForm } from '@/lib/scoringModelForm';
import { describeFormat, type GameRules, readGameRules } from '@/lib/sports';

const CALCULATIONS = { maior: 'vale a melhor', soma: 'o sistema soma', media: 'o sistema faz a média' };

const getWinnerText = ({ resultType, lowerWins }: ModelForm) =>
  resultType === 'tempo' ? 'Ganha o menor tempo'
    : resultType === 'distancia' ? 'Ganha a maior distância'
    : `Ganha quem faz ${lowerWins ? 'menos' : 'mais'} pontos`;

const getHeatsText = ({ usesHeats, lanes, allowsFinal }: ModelForm) =>
  usesHeats && ['Em baterias', lanes && `até ${lanes} raias`, allowsFinal && 'com final'].filter(Boolean).join(', ');

/** "1ª tentativa, 2ª tentativa..." vira "1ª a 6ª tentativa" */
function joinLabels(labels: string[]) {
  const numbered = labels.map(label => label.match(/^(\d+ª) (\S+)/));
  if (labels.length < 2 || numbered.some(match => !match || match[2] !== numbered[0]![2])) return labels.join(', ');
  return `${numbered[0]![1]} a ${numbered.at(-1)![1]} ${numbered[0]![2]}`;
}

function GameSummary({ rules }: { rules: GameRules }) {
  const { family, points: [win, draw] } = rules.sport;
  return (
    <span className="block space-y-1">
      <span className="block font-medium">Ganha quem vence mais {getGameNoun(rules).many}</span>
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
  const heats = getHeatsText(form);
  const calculation = getCalculation(fields);
  const partKeys = calculation?.parts.map(({ chave_campo: key }) => key) ?? [];
  const typed = form.fields.filter(({ source }) => !calculation || ![calculation.result.chave_campo, ...partKeys].includes(source?.chave_campo ?? ''));
  const labels = [
    ...(calculation ? [`${joinLabels(calculation.parts.map(({ rotulo_campo: label }) => label))} (${CALCULATIONS[calculation.type]})`] : []),
    ...typed.map(({ label }) => label),
  ];
  return (
    <span className="block space-y-1">
      <span className="block font-medium">{getWinnerText(form)}</span>
      {heats && <span className="block text-sm text-muted-foreground">{heats}</span>}
      <span className="block break-words text-sm text-muted-foreground">O juiz preenche: {labels.join(', ')}</span>
    </span>
  );
}
