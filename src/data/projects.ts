import {
  useList,
  useRows,
  useRecordData,
  useMe,
  useOverview,
  type Account,
  type Page,
  type University,
} from "./api";
export type Assignment = {
  id: number;
  team_id: number;
  project_id: number;
  period_name: string;
  starts_on: string;
  ends_on: string | null;
  status: "active" | "completed" | "paused";
  result: string;
};
export type AssignmentRow = Assignment & {
  members_count: number;
  mine: boolean;
};
export const useAssignments = (curator = "") =>
  useList<AssignmentRow>(
    "/project-teams" + (curator ? "?curator_id=" + curator : ""),
  );

export function includesDay(a: Assignment, day: string) {
  return a.starts_on <= day && (!a.ends_on || day <= a.ends_on);
}

export function assignmentStatus(
  a: Assignment,
  today: string,
): keyof typeof assignmentLabels {
  if (a.status === "completed" || (a.ends_on && a.ends_on < today))
    return "completed";
  if (a.status === "paused") return "paused";
  return a.starts_on > today ? "scheduled" : "active";
}

export const assignmentLabels = {
  completed: "Завершена",
  paused: "Приостановлена",
  scheduled: "Запланировано",
  active: "Активна",
};
export type ProjectRead = {
  id: number;
  title: string;
  description: string;
  expected_result: string;
  curator_ids: number[];
  status: "active" | "completed" | "continuing";
};
export type ProjectRow = ProjectRead & {
  curators: Account[];
  current_teams: { id: number; name: string }[];
  teams_total: number;
};
export function projectView(row: ProjectRow, userId: number) {
  return {
    slug: String(row.id),
    name: row.title,
    description: row.description,
    expectedResult: row.expected_result,
    status: row.status,
    active: row.status !== "completed",
    mine: row.curator_ids.includes(userId),
    curators: row.curators.map((c) => c.full_name),
    curatorAccounts: row.curators,
    curatorIds: row.curator_ids,
    currentTeams: row.current_teams.map((t) => t.name),
    teamsCount: row.teams_total,
  };
}
export type Project = ReturnType<typeof projectView>;
export function useProjectRows() {
  const me = useRecordData<Account>("/auth/me");
  const projects = useRows<ProjectRow>("/pages/projects");
  return me ? projects?.map((p) => projectView(p, me.id)) : undefined;
}
export function useProjects() {
  const me = useMe();
  return useList<ProjectRow>("/pages/projects").map((p) =>
    projectView(p, me.id),
  );
}
export function useProject(id: number) {
  const me = useMe();
  const data = useOverview<{
    project: ProjectRead;
    curators: Account[];
    periods: string[];
    assignments: Page<
      Assignment & { team_name: string; universities: University[] }
    >;
  }>(`/projects/${id}/overview`, { assignments: "offset" });
  return {
    project: projectView(
      {
        ...data.project,
        curators: data.curators,
        current_teams: [],
        teams_total: data.assignments.total,
      },
      me.id,
    ),
    periods: data.periods,
    assignments: data.assignments.items,
  };
}
