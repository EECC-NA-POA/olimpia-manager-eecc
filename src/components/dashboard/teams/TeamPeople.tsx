import type { ReactNode } from 'react';
import type { Team, TeamMember } from '@/lib/api/teams';
import { hasSeveralBranches } from './teamText';

interface TeamPeopleProps {
  team: Team;
  getWarning?: (member: TeamMember) => string | false;
  getAction?: (member: TeamMember) => ReactNode;
}

/** Quem está na equipe. A sede só se repete no nome quando há mais de uma. */
export function TeamPeople({ team, getWarning, getAction }: TeamPeopleProps) {
  const showsBranch = hasSeveralBranches(team);

  return (
    <ul className="divide-y border-t bg-muted/30">
      {team.members.map(member => {
        const warning = getWarning?.(member);
        return (
          <li key={member.id} className="flex min-h-12 items-center justify-between gap-2 py-1 pl-4 pr-1">
            <div className="min-w-0 py-1">
              <p className="break-words leading-snug">{member.name}</p>
              {showsBranch && member.branchName && <p className="break-words text-sm text-muted-foreground">{member.branchName}</p>}
              {warning && <p className="text-sm font-medium text-amber-800">{warning}</p>}
            </div>
            {getAction?.(member)}
          </li>
        );
      })}
    </ul>
  );
}
