import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { FOCUS_RING, UnreadBadge } from './parts';
import type { MenuGroup, MenuTask, TaskMenu } from './useTaskMenu';

const CLOSED_KEY = 'olimpia_menu_fechados';

/** Item do menu recolhido: o desenho com o nome embaixo */
export const NARROW_ITEM = 'relative flex min-h-[3.25rem] w-full flex-col items-center justify-center gap-1 px-0.5 py-1.5 text-center text-xs font-medium leading-tight';

const taskClass = (isCurrent: boolean) => cn(
  'flex min-h-[max(2.25rem,var(--tap))] w-full scroll-my-8 items-center gap-3 rounded-lg px-3 text-[0.9375rem] font-medium leading-tight transition-colors',
  FOCUS_RING,
  isCurrent ? 'bg-olimpics-green-deep text-white' : 'text-gray-900 hover:bg-olimpics-green-deep/10'
);

const TaskContent = ({ task: { icon: Icon, label, badge } }: { task: MenuTask }) => (
  <>
    <Icon className="h-5 w-5 shrink-0" />
    <span className="min-w-0 flex-1">{label}</span>
    <UnreadBadge count={badge} />
  </>
);

const countUnread = ({ tasks }: MenuGroup) => tasks.reduce((total, { badge }) => total + badge, 0);
const hasTask = ({ tasks }: MenuGroup, id?: string) => tasks.some(task => task.id === id);

/** Um desenho por grupo. As telas abrem ao lado, com o nome inteiro. */
export const NarrowGroups = ({ menu: { groups, current } }: { menu: TaskMenu }) => (
  <div className="space-y-0.5">
    {groups.map(group => {
      const { title, icon: Icon, tasks } = group;
      return (
        <DropdownMenu key={title} modal={false}>
          <DropdownMenuTrigger
            className={cn(
              NARROW_ITEM, 'rounded-lg transition-colors', FOCUS_RING,
              hasTask(group, current?.id) ? 'bg-olimpics-green-deep text-white' : 'text-gray-900 hover:bg-olimpics-green-deep/10 data-[state=open]:bg-olimpics-green-deep/10'
            )}
          >
            <Icon className="h-5 w-5" />
            {title}
            <UnreadBadge count={countUnread(group)} className="absolute right-1 top-0.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start" sideOffset={8} className="w-64 rounded-xl p-2">
            <DropdownMenuLabel className="px-3 font-display text-xl font-semibold leading-none text-olimpics-green-deep">{title}</DropdownMenuLabel>
            {tasks.map(task => (
              <DropdownMenuItem key={task.id} asChild className={cn(taskClass(task.id === current?.id), 'cursor-pointer')}>
                <Link to={task.to} aria-current={task.id === current?.id ? 'page' : undefined}><TaskContent task={task} /></Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    })}
  </div>
);

const readClosed = () => localStorage.getItem(CLOSED_KEY)?.split('|') ?? [];

/** Todos os grupos nascem abertos. O navegador guarda só os que a pessoa fechou. */
export function OpenGroups({ menu: { groups, current } }: { menu: TaskMenu }) {
  const listRef = useRef<HTMLDivElement>(null);
  const [closed, setClosed] = useState(readClosed);
  const currentTitle = groups.find(group => hasTask(group, current?.id))?.title ?? '';
  const isCurrentClosed = closed.includes(currentTitle);

  const toggle = (title: string) => {
    const isClosing = !closed.includes(title);
    const change = (titles: string[]) => [...titles.filter(item => item !== title), ...(isClosing ? [title] : [])];
    localStorage.setItem(CLOSED_KEY, change(readClosed()).join('|'));
    setClosed(change);
  };

  // O nome da tela em que a pessoa está fica sempre à vista, mesmo que ela tenha fechado o grupo antes
  useLayoutEffect(() => {
    setClosed(titles => titles.filter(title => title !== currentTitle));
  }, [current?.id, currentTitle]);

  useLayoutEffect(() => {
    const showCurrent = () => listRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
    showCurrent();
    // A letra dos títulos chega depois e empurra os itens
    document.fonts.ready.then(showCurrent);
  }, [current?.id, isCurrentClosed]);

  return (
    <div ref={listRef}>
      {groups.map(group => {
        const { title, tasks } = group;
        const isOpen = !closed.includes(title);
        return (
          <div key={title}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggle(title)}
              className={cn('flex min-h-[max(2.25rem,var(--tap))] w-full items-center gap-2 rounded-lg px-3 text-left font-display text-xl font-semibold text-olimpics-green-deep transition-colors hover:bg-olimpics-green-deep/5', FOCUS_RING)}
            >
              <span className="flex-1">{title}</span>
              {!isOpen && <UnreadBadge count={countUnread(group)} className="font-sans" />}
              <ChevronDown className={cn('h-5 w-5 shrink-0 transition-transform motion-reduce:transition-none', isOpen && 'rotate-180')} />
            </button>
            {isOpen && (
              <ul aria-label={title} className="space-y-0.5 pb-1.5">
                {tasks.map(task => (
                  <li key={task.id}>
                    <Link to={task.to} aria-current={task.id === current?.id ? 'page' : undefined} className={taskClass(task.id === current?.id)}>
                      <TaskContent task={task} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
