import type { ComponentType, ReactNode } from 'react';
import type { PieceData, Pose } from '@/components/venue/Piece';
import type { Entrant } from '@/hooks/useEntrants';
import type { EventModality } from '@/hooks/useEventModalities';
import type { Score } from '@/lib/api/scores';
import type { FillOptions, HeatPlan, Place, Runner, Seat } from '@/lib/heats';
import type { GetSpot } from '@/lib/planMerge';
import type { PlanText } from '@/lib/planText';
import type { CampoModelo } from '@/types/dynamicScoring';

/** O que toda tela de montar recebe */
export interface PlannerProps {
  eventId: string;
  modality: EventModality;
  modelId: number;
  fields: CampoModelo[];
  entrants: Entrant[];
  scores: Score[];
  /** Evento fechado: só dá para ver e imprimir */
  canEdit: boolean;
  onBack: () => void;
}

export interface SeatPiece extends PieceData {
  /** De quem compete */
  number?: string;
  /** Nulo quando não há lugar marcado */
  lane: number | null;
}

export interface BoardProps {
  /** De cima a baixo no desenho. Sem nenhum, o desenho mostra só a moldura, com `children`. */
  seats: SeatPiece[];
  /** O desenho em palavras, para quem não o vê */
  label: string;
  size: number;
  /** Quem espera, na beira do desenho */
  children?: ReactNode;
}

export interface SheetsProps {
  title: string;
  fields: CampoModelo[];
  printedAt: Date;
  runners: Runner[];
  entrants: Entrant[];
  size: number;
  /** Com a ordem do revezamento e as horas. Nulo quando as notas saíram sem ninguém montar. */
  plan: HeatPlan | null;
}

export interface BelowProps {
  eventId: string;
  plan: HeatPlan | null;
  entrants: Entrant[];
  /** Quem está na mão */
  handId?: string;
  canEdit: boolean;
  /** Salva sozinho. O texto diz o que mudou: "Ana faz a largada." */
  onChange: (plan: HeatPlan, message: string) => void;
}

export interface FinalPickerProps {
  modality: EventModality;
  fields: CampoModelo[];
  entrants: Entrant[];
  runners: Runner[];
  size: number;
  onPick: (places: Place[]) => void;
  onClose: () => void;
}

/** Uma modalidade na tela de montar: o desenho, as palavras e como as pessoas se distribuem */
export interface PlanBoard {
  /** O que se monta aqui, quando não são as raias: "Ordem de apresentação" */
  title?: string;
  text: PlanText;
  words: {
    /** "Toque em uma pessoa e depois na raia." */
    help: string;
    /** "Na borda, sem raia" */
    waiting: string;
    /** "Todo mundo tem raia" */
    complete: string;
    /** "sem raia" */
    without: string;
    /** "Tirar da raia" */
    takeOut: string;
    /** "Sortear as raias" */
    draw: string;
    /** O lugar vago, com alguém na mão. Na fila: "Colocar no fim" */
    putHere?: string;
    /** Quem vê antes de mostrar aos atletas, quando o juiz não vê o nome */
    draft?: string;
  };
  /** A cor das abas: classe `is-...` de `.board-tabs`, em `board.css` */
  surface: string;
  /** De quem espera */
  pose: Pose;
  size: {
    initial: number;
    /** Sem pergunta, quem diz são as regras */
    question?: {
      title: string;
      unit: string;
      hint?: string;
      min: number;
      max: number;
      step?: number;
      /** Quando o que se conta não são os lugares: 20 cadeiras são "10" tabuleiros */
      format?: (size: number) => string;
    };
  };
  /** Os lugares de uma vez. Nulo quando não há lugar marcado, como na largada em ondas. Com `heat`, só os que aparecem nessa vez. */
  getLanes: (size: number, heat?: number) => number[] | null;
  /** O que conta como o mesmo lugar quando duas pessoas montam ao mesmo tempo. Sem isto, cada raia. */
  getSpot?: GetSpot;
  /** Em que ordem os lugares enchem, quando não é a do desenho */
  getFillOrder?: (size: number) => number[];
  /** "Com 6 raias, são 3 baterias." */
  getStartText: (count: number, size: number) => string;
  Board: ComponentType<BoardProps>;
  Preview: ComponentType<{ size: number }>;
  Sheets: ComponentType<SheetsProps>;
  /** Embaixo do desenho, o que mais se monta nesta prova: a ordem do revezamento, a hora de cada turno */
  Below?: ComponentType<BelowProps>;
  /** Embaixo do nome, no lugar do número e da sede */
  getDetail?: (entrant: Entrant, plan: HeatPlan | null) => ReactNode;
  /** Por que não tem nota, com as palavras da prova: trabalho não falta, ele não é entregue */
  describeSituation?: (situation: string) => string;
  /** Tocar em quem já tem nota, e por isso não muda de lugar, abre o que ela tem */
  onOpen?: (id: string) => void;
  /**
   * Fila, em que sempre cabe mais um no fim. `numbered`: cada um fica com o seu número, e quem sai
   * deixa o dele livre. `closed`: a fila anda para fechar o buraco, e depois da primeira nota só
   * entra gente no fim.
   */
  queue?: 'numbered' | 'closed';
  /** Uma vez só, sem abas de vez */
  isSingleTurn?: boolean;
  /** Fila comprida em páginas: "1 a 8", "9 a 16" */
  pageSize?: number;
  /** O nome da página, quando não são os números dos lugares: "Mesas 1 a 6" */
  getPageLabel?: (heat: number, lanes: number[], turnCount: number) => string;
  /** Com todo mundo no lugar, o que acontece se o vago continuar assim. `getCall` diz como chamar cada um. */
  getFreeDetail?: (seat: Seat, runners: Runner[], getCall: (id: string) => string) => string | undefined;
  /** A nota desta modalidade não diz a vez: vale a da montagem */
  borrowsTurn?: boolean;
  /** O sorteio, quando não é o das raias */
  fill?: (options: FillOptions) => Place[];
  /** Só em prova com final */
  FinalPicker?: ComponentType<FinalPickerProps>;
}
