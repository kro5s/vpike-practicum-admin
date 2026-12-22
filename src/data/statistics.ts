import { useResource, useList, useToday, type Account } from "./api";

import { assignmentStatus, useAssignments, type ProjectRow } from "./projects";
import { useTeams } from "./teams";
type Statistics = {
  projects_total: number;
  teams_total: number;
  students_total: number;
  meetings_upcoming: number;
  universities_total: number;
  project_teams_total: number;
  students_by_university: {
    university_id: number;
    university_name: string;
    students_total: number;
  }[];
};
export function useStatistics(period: string) {
  const today = useToday();
  const stats = useResource<Statistics>("/statistics");
  const projects = useList<ProjectRow>("/pages/projects");
  const teams = useTeams();
  const assignments = useAssignments();
  const curators = useList<Account>("/accounts?system_role=curator");
  const reports = curators
    .map((c) => ({
      id: String(c.id),
      name: c.full_name,
      projects: projects
        .filter((p) => p.curator_ids.includes(c.id))
        .map((p) => {
          const rows = assignments.filter(
            (a) =>
              a.project_id === p.id && (!period || a.period_name === period),
          );
          return {
            id: p.id,
            name: p.title,
            teams: teams
              .filter((t) => rows.some((a) => a.team_id === Number(t.slug)))
              .map((t) => ({
                ...t,
                active: rows.some(
                  (a) =>
                    a.team_id === Number(t.slug) &&
                    assignmentStatus(a, today) === "active",
                ),
              })),
          };
        })
        .filter((p) => !period || p.teams.length),
    }))
    .filter((c) => !period || c.projects.length);
  return {
    stats,
    reports,
    periods: ["", ...new Set(assignments.map((a) => a.period_name))],
    curators,
  };
}
export type CuratorReport = ReturnType<typeof useStatistics>["reports"][number];
export function totals(report: CuratorReport) {
  return {
    teams: new Set(report.projects.flatMap((p) => p.teams.map((t) => t.slug)))
      .size,
  };
}
