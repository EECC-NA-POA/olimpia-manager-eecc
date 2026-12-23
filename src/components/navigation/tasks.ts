import {
  Award, Bell, BookOpen, Building2, CalendarDays, ChartColumn, ClipboardCheck, ClipboardPen, FileText, Flag,
  House, Library, ListChecks, ListPlus, type LucideIcon, Medal, Megaphone, MessageCircle, Percent, Rows4, Settings2, Shirt,
  SlidersHorizontal, Ticket, Trophy, UserCheck, UserCog, UserPlus, Users,
} from 'lucide-react';
import { AREAS, type RestrictedArea } from '@/lib/access/roles';

/**
 * Cadastro único do que se faz no sistema. O menu do computador, a barra e a
 * folha do celular, o título da tela e o ?secao= saem todos daqui.
 * Quem pode abrir cada área continua só em lib/access/roles.ts.
 */

export const SECTION_PARAM = 'secao';
/** Sede escolhida em uma seção */
export const BRANCH_PARAM = 'sede';

/** O que precisa valer para a tarefa aparecer. Quem responde é o useTaskMenu. */
export type Need = 'scores' | 'attendance' | 'openEvent' | 'ownDashboard' | 'ownResults' | 'representatives';

/** Onde uma tarefa abre: uma tela comum ou uma seção de área com papel restrito */
export interface Place {
  path: string;
  area?: RestrictedArea;
  section?: string;
  /** Nome na troca do alto da tela, quando a mesma tarefa abre em mais de um lugar */
  label?: string;
  needs?: Need[];
}

export interface Task {
  id: string;
  label: string;
  /** Na barra do celular, quando o nome não cabe em uma linha */
  shortLabel?: string;
  icon: LucideIcon;
  /** O que se faz ali. Só no computador: no celular o nome da tela já diz, e a lista sobe. */
  hint?: string;
  /** No lugar do `hint`, quando avisa algo que o nome não diz: aparece também no celular */
  notice?: string;
  /** Do mais abrangente para o mais restrito. Com nomes iguais, vale o primeiro que a pessoa pode abrir. */
  places: Place[];
}

const page = (path: string, extra?: Partial<Place>): Place => ({ path, ...extra });
const inArea = (area: RestrictedArea, section?: string, extra?: Partial<Place>): Place => ({ path: AREAS[area].path, area, section, ...extra });

const wholeEvent = (section: string, ...needs: Need[]) => inArea('organizador', section, { label: 'Evento inteiro', needs });
const myDelegation = (section: string, ...needs: Need[]) => inArea('delegacao', section, { label: 'Minha delegação', needs });
const myModalities = (section: string, ...needs: Need[]) => inArea('monitor', section, { label: 'Minhas modalidades', needs: ['attendance', ...needs] });

export const TASK_GROUPS: { title: string; icon: LucideIcon; tasks: Task[] }[] = [
  {
    title: 'Meu evento',
    icon: House,
    tasks: [
      { id: 'inicio', label: 'Início', icon: House, places: [page('/athlete-dashboard', { needs: ['ownDashboard'] })] },
      {
        id: 'visao-geral', label: 'Visão geral', icon: ChartColumn, hint: 'Quantos se inscreveram, quanto falta pagar e o que espera por você.',
        places: [wholeEvent('statistics'), myDelegation('statistics')],
      },
      {
        id: 'cronograma', label: 'Cronograma', icon: CalendarDays, hint: 'O que acontece em cada dia, a que horas e onde.',
        places: [page('/cronograma', { label: 'Ver' }), inArea('administracao', 'schedule', { label: 'Editar' }), { ...myModalities('cronograma', 'openEvent'), label: 'Editar' }],
      },
      { id: 'pontuacoes', label: 'Pontuações', icon: Trophy, hint: 'Cada resultado aparece aqui assim que o juiz lança.', places: [page('/scores', { needs: ['scores', 'ownResults'] })] },
      {
        id: 'regulamento', label: 'Regulamento', icon: BookOpen, hint: 'As regras oficiais do evento.',
        places: [page('/regulamento', { label: 'Ler' }), inArea('administracao', 'regulations', { label: 'Editar' })],
      },
    ],
  },
  {
    title: 'Pessoas e inscrições',
    icon: Users,
    tasks: [
      { id: 'atletas', label: 'Atletas', icon: Users, hint: 'Abra a ficha para ver contato, pagamento e modalidades.', places: [wholeEvent('athletes'), myDelegation('athletes')] },
      { id: 'inscricoes', label: 'Inscrições', icon: ListChecks, hint: 'Aprove ou reprove quem pediu para competir.', places: [wholeEvent('enrollments'), myDelegation('enrollments')] },
      {
        id: 'inscricao-em-lote', label: 'Inscrição em lote', icon: ListPlus, notice: 'Inscreva várias pessoas de uma vez. A inscrição já entra confirmada.',
        places: [wholeEvent('bulk-enroll'), myDelegation('bulk-enroll')],
      },
      {
        id: 'representantes', label: 'Representantes', icon: UserCheck, notice: 'Quem responde por cada modalidade em cada sede. Só vale quem tem inscrição confirmada nela.',
        places: [wholeEvent('representatives'), myDelegation('representatives', 'representatives')],
      },
      { id: 'delegacoes', label: 'Delegações', icon: Flag, notice: 'Junte sedes em uma delegação e diga quem responde por ela.', places: [wholeEvent('delegations')] },
    ],
  },
  {
    title: 'Provas e resultados',
    icon: Trophy,
    tasks: [
      { id: 'provas', label: 'Provas', icon: ClipboardPen, notice: 'Escolha a modalidade para ver ou lançar os resultados.', places: [inArea('juiz', undefined, { needs: ['scores'] })] },
      { id: 'chamadas', label: 'Chamadas', icon: ClipboardCheck, hint: 'Marque quem veio e veja as chamadas já feitas.', places: [myModalities('chamadas')] },
      { id: 'minhas-modalidades', label: 'Minhas modalidades', icon: Medal, hint: 'As modalidades em que você é monitor e quem está em cada uma.', places: [myModalities('modalidades')] },
      {
        id: 'montar-provas', label: 'Montar provas', icon: Rows4, notice: 'Escolha a prova e diga quem vai em cada lugar. O juiz já recebe tudo montado.',
        places: [inArea('provas', undefined, { needs: ['scores'] })],
      },
      {
        id: 'equipes', label: 'Equipes', icon: Shirt, hint: 'Monte as equipes com quem tem inscrição confirmada.',
        places: [wholeEvent('teams'), myDelegation('teams')],
      },
      {
        id: 'classificacao', label: 'Classificação', icon: Award, notice: 'Escolha a modalidade para ver quem ganhou. Só a organização vê.',
        places: [page('/classificacao', { area: 'provas', needs: ['scores'] })],
      },
      {
        id: 'frequencia', label: 'Frequência', icon: Percent, hint: 'Quantos vieram às chamadas e quem anda faltando.',
        places: [wholeEvent('attendance-report'), myModalities('relatorios')],
      },
    ],
  },
  {
    title: 'Comunicação',
    icon: Megaphone,
    tasks: [
      { id: 'notificacoes', label: 'Notificações', icon: Bell, hint: 'Os avisos que chegaram para você.', places: [page('/notifications')] },
      {
        id: 'avisos-aos-atletas', label: 'Avisos aos atletas', icon: Megaphone, hint: 'O aviso chega nas notificações dos atletas.',
        places: [wholeEvent('notifications'), myDelegation('notifications'), myModalities('notificacoes', 'openEvent')],
      },
      {
        id: 'grupos-de-whatsapp', label: 'Grupos de WhatsApp', icon: MessageCircle, notice: 'Quem tem inscrição confirmada vê o link na própria tela. Um grupo pode juntar várias modalidades.',
        places: [wholeEvent('whatsapp-groups'), myDelegation('whatsapp-groups')],
      },
    ],
  },
  {
    title: 'Configurar o evento',
    icon: Settings2,
    tasks: [
      { id: 'dados-do-evento', label: 'Dados do evento', shortLabel: 'Evento', icon: FileText, hint: 'Nome, datas, local e a página que divulga o evento.', places: [inArea('administracao', 'basic-info')] },
      { id: 'perfis-e-taxas', label: 'Taxas e papéis', icon: Ticket, hint: 'Quanto custa participar, como se paga e o que cada papel da equipe faz.', places: [inArea('administracao', 'profiles')] },
      { id: 'sedes', label: 'Sedes que participam', icon: Building2, hint: 'Marque as sedes que entram neste evento.', places: [inArea('administracao', 'branches')] },
      { id: 'modalidades', label: 'Modalidades', icon: Medal, hint: 'Crie as modalidades e diga quem pode competir em cada uma.', places: [inArea('administracao', 'modalities')] },
      {
        id: 'regras-de-pontuacao', label: 'Regras de pontuação', icon: SlidersHorizontal, notice: 'Escolha a modalidade e responda poucas perguntas. A ficha do juiz fica pronta.',
        places: [inArea('administracao', 'regras-de-pontuacao')],
      },
      { id: 'documentacao', label: 'Documentações', icon: Library, hint: 'Guias do sistema para quem organiza.', places: [inArea('administracao', 'documentations')] },
    ],
  },
  {
    title: 'Usuários',
    icon: UserCog,
    tasks: [
      { id: 'perfis-dos-usuarios', label: 'Papéis no evento', shortLabel: 'Papéis', icon: UserCog, hint: 'Diga o que cada pessoa faz neste evento: atleta, juiz, monitor, organização.', places: [inArea('master', 'user-profiles')] },
      { id: 'cadastro-de-usuarios', label: 'Contas', icon: UserPlus, hint: 'Crie a conta de uma pessoa, mude a sede ou tire o acesso.', places: [inArea('master', 'user-management')] },
    ],
  },
];

/** Depois da tela inicial da pessoa, o que entra na barra do celular: as primeiras que ela tem. O sino fica no alto. */
export const BAR_TASKS = ['provas', 'chamadas', 'atletas', 'inscricoes', 'cronograma', 'pontuacoes', 'frequencia', 'regulamento'];

/** Seção que abre quando o endereço não diz qual */
const FIRST_SECTIONS: Partial<Record<RestrictedArea, string>> = {
  organizador: 'statistics',
  delegacao: 'statistics',
  monitor: 'chamadas',
  administracao: 'basic-info',
  master: 'user-profiles',
};

const ALL_TASKS = TASK_GROUPS.flatMap(({ tasks }) => tasks);

const isFirstSection = ({ area, section }: Place) => section === (area && FIRST_SECTIONS[area]);

/** `branchId`: a sede escolhida na seção anterior continua nesta */
export function getPlaceUrl(place: Place, branchId?: string | null): string {
  const params = new URLSearchParams();
  if (place.section && !isFirstSection(place)) params.set(SECTION_PARAM, place.section);
  if (branchId) params.set(BRANCH_PARAM, branchId);
  const search = params.toString();
  return search ? `${place.path}?${search}` : place.path;
}

/** Lugar que o endereço abre. `/rota/123` é uma tela de dentro de `/rota`. */
export function findPlace(pathname: string, search = ''): Place | undefined {
  const requested = new URLSearchParams(search).get(SECTION_PARAM);
  const places = ALL_TASKS.flatMap(task => task.places).filter(({ path }) => `${pathname}/`.startsWith(`${path}/`));
  return places.find(({ section }) => section && section === requested) ?? places.find(isFirstSection);
}

export const findTask = (place: Place | undefined): Task | undefined =>
  place && ALL_TASKS.find(({ places }) => places.includes(place));
