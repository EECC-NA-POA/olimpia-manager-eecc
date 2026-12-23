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
    /** Quantas pessoas em cada alvo ou pista de boliche */
    por_raia?: number;
    /** Outras modalidades que largam junto com esta */
    larga_com?: number[];
    /** Quantos correm em cada equipe do revezamento */
    por_equipe?: number;
    // Modelo pronto. No resultado: qual modelo e como o sistema calcula
    modelo?: 'race' | 'attempts' | 'height' | 'rounds' | 'criteria' | 'games' | 'chess';
    /** Onde a prova acontece, para o desenho (`Venue`, em `src/lib/venues.ts`) */
    local?: string;
    calculo?: 'maior' | 'soma' | 'media';
    tiros?: number;
    decide?: 'wins' | 'points' | 'match';
    /** Formato dos jogos: sets, minutos, mesas */
    jogo?: Record<string, string | number>;
    /** Salto em altura, em centímetros */
    barra?: { inicio: number; sobe: number };
    jurados?: number;
    /** O jurado vê só o número do trabalho */
    sem_nome?: boolean;
    /** Quanto pode valer cada jogada */
    valores?: number[];
    // Nos campos que entram na conta
    parte?: boolean;
    peso?: number;
    final?: boolean;
    // No campo `sorteio`: quem compete em cada vez e em que lugar (`src/lib/heats.ts`)
    por_bateria?: number;
    rascunho?: boolean;
    lugares?: { id: string; bateria: number; raia: number | null }[];
    /** Revezamento: a ordem das pessoas de cada equipe */
    ordem?: Record<string, (string | null)[]>;
    /** Jogos: as equipes de cada grupo */
    grupos?: string[][];
    /** A hora em que cada vez começa */
    horas?: Record<string, string>;
  } | null;
}
