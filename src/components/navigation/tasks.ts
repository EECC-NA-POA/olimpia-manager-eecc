import {
  Award, Bell, BookOpen, Building2, CalendarDays, ChartColumn, ClipboardCheck, ClipboardPen, FileText, Flag,
  House, Library, ListChecks, ListPlus, type LucideIcon, Medal, Megaphone, MessageCircle, Percent, Rows4, Settings2, Shirt,
  SlidersHorizontal, Ticket, Trophy, UserCheck, UserCog, UserPlus, Users,
} from 'lucide-react';
import { AREAS, type RestrictedArea } from '@/lib/access/roles';
import { t, tAs } from '@/i18n/t';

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

const wholeEvent = (section: string, ...needs: Need[]) => inArea('organizador', section, { label: t('Evento inteiro'), needs });
const myDelegation = (section: string, ...needs: Need[]) => inArea('delegacao', section, { label: t('Minha delegação'), needs });
const myModalities = (section: string, ...needs: Need[]) => inArea('monitor', section, { label: t('Minhas modalidades'), needs: ['attendance', ...needs] });

export const TASK_GROUPS: { title: string; icon: LucideIcon; tasks: Task[] }[] = [
  {
    title: t('Meu evento'),
    icon: House,
    tasks: [
      { id: 'inicio', label: t('Início'), icon: House, places: [page('/athlete-dashboard', { needs: ['ownDashboard'] })] },
      {
        id: 'visao-geral', label: t('Visão geral'), shortLabel: tAs('barra de baixo, até 10 letras')`Visão geral`, icon: ChartColumn, hint: t('Quantos se inscreveram, quanto falta pagar e o que espera por você.'),
        places: [wholeEvent('statistics'), myDelegation('statistics')],
      },
      {
        id: 'cronograma', label: t('Cronograma'), icon: CalendarDays, hint: t('O que acontece em cada dia, a que horas e onde.'),
        places: [page('/cronograma', { label: t('Ver') }), inArea('administracao', 'schedule', { label: t('Editar') }), { ...myModalities('cronograma', 'openEvent'), label: t('Editar') }],
      },
      { id: 'pontuacoes', label: t('Pontuações'), icon: Trophy, hint: t('Cada resultado aparece aqui assim que o juiz lança.'), places: [page('/scores', { needs: ['scores', 'ownResults'] })] },
      {
        id: 'regulamento', label: t('Regulamento'), icon: BookOpen, hint: t('As regras oficiais do evento.'),
        places: [page('/regulamento', { label: t('Ler') }), inArea('administracao', 'regulations', { label: t('Editar') })],
      },
    ],
  },
  {
    title: t('Pessoas e inscrições'),
    icon: Users,
    tasks: [
      { id: 'atletas', label: t('Atletas'), icon: Users, hint: t('Abra a ficha para ver contato, pagamento e modalidades.'), places: [wholeEvent('athletes'), myDelegation('athletes')] },
      { id: 'inscricoes', label: t('Inscrições'), shortLabel: tAs('barra de baixo, até 10 letras')`Inscrições`, icon: ListChecks, hint: t('Aprove ou reprove quem pediu para competir.'), places: [wholeEvent('enrollments'), myDelegation('enrollments')] },
      {
        id: 'inscricao-em-lote', label: t('Inscrição em lote'), icon: ListPlus, notice: t('Inscreva várias pessoas de uma vez. A inscrição já entra confirmada.'),
        places: [wholeEvent('bulk-enroll'), myDelegation('bulk-enroll')],
      },
      {
        id: 'representantes', label: t('Representantes'), icon: UserCheck, notice: t('Quem responde por cada modalidade em cada sede. Só vale quem tem inscrição confirmada nela.'),
        places: [wholeEvent('representatives'), myDelegation('representatives', 'representatives')],
      },
      { id: 'delegacoes', label: t('Delegações'), icon: Flag, notice: t('Junte sedes em uma delegação e diga quem responde por ela.'), places: [wholeEvent('delegations')] },
    ],
  },
  {
    title: t('Provas e resultados'),
    icon: Trophy,
    tasks: [
      { id: 'provas', label: t('Provas'), shortLabel: tAs('barra de baixo, até 10 letras')`Provas`, icon: ClipboardPen, notice: t('Escolha a modalidade para ver ou lançar os resultados.'), places: [inArea('juiz', undefined, { needs: ['scores'] })] },
      { id: 'chamadas', label: t('Chamadas'), icon: ClipboardCheck, hint: t('Marque quem veio e veja as chamadas já feitas.'), places: [myModalities('chamadas')] },
      { id: 'minhas-modalidades', label: t('Minhas modalidades'), icon: Medal, hint: t('As modalidades em que você é monitor e quem está em cada uma.'), places: [myModalities('modalidades')] },
      {
        id: 'montar-provas', label: t('Montar provas'), icon: Rows4, notice: t('Escolha a prova e diga quem vai em cada lugar. O juiz já recebe tudo montado.'),
        places: [inArea('provas', undefined, { needs: ['scores'] })],
      },
      {
        id: 'equipes', label: t('Equipes'), icon: Shirt, hint: t('Monte as equipes com quem tem inscrição confirmada.'),
        places: [wholeEvent('teams'), myDelegation('teams')],
      },
      {
        id: 'classificacao', label: t('Classificação'), icon: Award, notice: t('Escolha a modalidade para ver quem ganhou. Só a organização vê.'),
        places: [page('/classificacao', { area: 'provas', needs: ['scores'] })],
      },
      {
        id: 'frequencia', label: t('Frequência'), icon: Percent, hint: t('Quantos vieram às chamadas e quem anda faltando.'),
        places: [wholeEvent('attendance-report'), myModalities('relatorios')],
      },
    ],
  },
  {
    title: t('Comunicação'),
    icon: Megaphone,
    tasks: [
      { id: 'notificacoes', label: t('Notificações'), icon: Bell, hint: t('Os avisos que chegaram para você.'), places: [page('/notifications')] },
      {
        id: 'avisos-aos-atletas', label: t('Avisos aos atletas'), icon: Megaphone, hint: t('O aviso chega nas notificações dos atletas.'),
        places: [wholeEvent('notifications'), myDelegation('notifications'), myModalities('notificacoes', 'openEvent')],
      },
      {
        id: 'grupos-de-whatsapp', label: t('Grupos de WhatsApp'), icon: MessageCircle, notice: t('Quem tem inscrição confirmada vê o link na própria tela. Um grupo pode juntar várias modalidades.'),
        places: [wholeEvent('whatsapp-groups'), myDelegation('whatsapp-groups')],
      },
    ],
  },
  {
    title: t('Configurar o evento'),
    icon: Settings2,
    tasks: [
      { id: 'dados-do-evento', label: t('Dados do evento'), shortLabel: t('Evento'), icon: FileText, hint: t('Nome, datas, local e a página que divulga o evento.'), places: [inArea('administracao', 'basic-info')] },
      { id: 'perfis-e-taxas', label: t('Taxas e papéis'), icon: Ticket, hint: t('Quanto custa participar, como se paga e o que cada papel da equipe faz.'), places: [inArea('administracao', 'profiles')] },
      { id: 'sedes', label: t('Sedes que participam'), icon: Building2, hint: t('Marque as sedes que entram neste evento.'), places: [inArea('administracao', 'branches')] },
      { id: 'modalidades', label: t('Modalidades'), icon: Medal, hint: t('Crie as modalidades e diga quem pode competir em cada uma.'), places: [inArea('administracao', 'modalities')] },
      {
        id: 'regras-de-pontuacao', label: t('Regras de pontuação'), icon: SlidersHorizontal, notice: t('Escolha a modalidade e responda poucas perguntas. A ficha do juiz fica pronta.'),
        places: [inArea('administracao', 'regras-de-pontuacao')],
      },
      { id: 'documentacao', label: t('Documentações'), icon: Library, hint: t('Guias do sistema para quem organiza.'), places: [inArea('administracao', 'documentations')] },
    ],
  },
  {
    title: t('Usuários'),
    icon: UserCog,
    tasks: [
      { id: 'perfis-dos-usuarios', label: t('Papéis no evento'), shortLabel: t('Papéis'), icon: UserCog, hint: t('Diga o que cada pessoa faz neste evento: atleta, juiz, monitor, organização.'), places: [inArea('master', 'user-profiles')] },
      { id: 'cadastro-de-usuarios', label: t('Contas'), icon: UserPlus, hint: t('Crie a conta de uma pessoa, mude a sede ou tire o acesso.'), places: [inArea('master', 'user-management')] },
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
