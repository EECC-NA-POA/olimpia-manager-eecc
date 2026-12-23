export interface CampoModelo {
  id: number;
  modelo_id: number;
  chave_campo: string;
  rotulo_campo: string;
  tipo_input: 'number' | 'integer' | 'text' | 'select' | 'calculated' | 'checkbox' | 'config' | 'configuration';
  obrigatorio: boolean;
  ordem_exibicao: number;
  metadados: {
    min?: number;
    max?: number;
    step?: number;
    opcoes?: string[];
    placeholder?: string;
    // Metadados para campos calculados
    regra_tipo?: string;
    tipo_calculo?: 'colocacao_bateria' | 'colocacao_final' | 'custom';
    campo_referencia?: string;
    contexto?: 'bateria' | 'modalidade' | 'evento';
    formula?: string;
    ordem_calculo?: 'asc' | 'desc';
    // Novos metadados para máscaras de resultado
    formato_resultado?: 'tempo' | 'distancia' | 'pontos';
    mascara?: string;
    unidade_display?: string;
    // Metadados para configurações de bateria
    baterias?: boolean;
    num_raias?: number;
    permite_final?: boolean;
    max_baterias?: number;
    allows_final?: boolean;
    // Modelo pronto. No resultado: qual modelo e como o sistema calcula
    modelo?: 'race' | 'attempts' | 'rounds' | 'criteria' | 'games';
    calculo?: 'maior' | 'soma' | 'media';
    tiros?: number;
    decide?: 'wins' | 'points' | 'match';
    // Nos campos que entram na conta
    parte?: boolean;
    peso?: number;
    final?: boolean;
    // No campo `sorteio`: quem corre em cada bateria (`src/lib/heats.ts`)
    por_bateria?: number;
    rascunho?: boolean;
    lugares?: { id: string; bateria: number; raia: number | null }[];
  } | null;
}
