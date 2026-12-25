import { useRows, useRecordData, type Account } from "./api";

import {
  assignmentStatus,
  type AssignmentRow,
  type ProjectRow,
} from "./projects";
import { useTeamRows } from "./teams";
import type { StudentRow } from "./students";
import type { MeetingRead } from "./meetings";

export function useStatistics(period: string) {
  const today = useRecordData<string>("/lookups/today");
  const students = useRows<StudentRow>("/pages/students");
  const meetings = useRows<MeetingRead>("/meetings");
  const projects = useRows<ProjectRow>("/pages/projects");
  const teams = useTeamRows();
  const assignments = useRows<AssignmentRow>("/project-teams");
  const curators = useRows<Account>("/accounts?system_role=curator");
  if (
    !today ||
    !students ||
    !meetings ||
    !projects ||
    !teams ||
    !assignments ||
    !curators
  )
    return {
      loading: true,
      periods: [""],
      reports: [],
      curators: curators ?? [],
    };
  const studentIds = new Map<number, Set<number>>();
  for (const student of students) {
    for (const { project_team_id } of student.periods) {
      if (!studentIds.has(project_team_id))
        studentIds.set(project_team_id, new Set());
      studentIds.get(project_team_id)!.add(student.id);
    }
  }
  const completed = new Map<number, MeetingRead[]>();
  for (const meeting of meetings) {
    const id = meeting.project_team_id;
    if (id == null || meeting.status !== "completed") continue;
    if (!completed.has(id)) completed.set(id, []);
    completed.get(id)!.push(meeting);
  }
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
              .map((t) => {
                const linked = rows.filter((a) => a.team_id === Number(t.slug));
                const sessions = linked.flatMap(
                  (a) => completed.get(a.id) ?? [],
                );
                const states = linked.map((a) => assignmentStatus(a, today));
                return {
                  ...t,
                  assignments: linked,
                  students: linked.flatMap((a) => [
                    ...(studentIds.get(a.id) ?? []),
                  ]),
                  attended: sessions.filter((m) =>
                    m.attendance.some(
                      (mark) => mark.account_id === c.id && mark.present,
                    ),
                  ).length,
                  meetings: sessions.length,
                  state: states.includes("active")
                    ? "active"
                    : states.includes("paused")
                      ? "paused"
                      : states.includes("scheduled")
                        ? "scheduled"
                        : "completed",
                };
              }),
          };
        })
        .filter((p) => !period || p.teams.length),
    }))
    .filter((c) => !period || c.projects.length);
  return {
    loading: false,
    reports,
    periods: ["", ...new Set(assignments.map((a) => a.period_name))],
    curators,
  };
}
export type CuratorReport = ReturnType<typeof useStatistics>["reports"][number];
export function totals(report: CuratorReport) {
  const teams = report.projects.flatMap((p) => p.teams);
  return {
    teams: new Set(teams.map((t) => t.slug)).size,
    students: new Set(teams.flatMap((t) => t.students)).size,
    attended: teams.reduce((sum, t) => sum + t.attended, 0),
    meetings: teams.reduce((sum, t) => sum + t.meetings, 0),
  };
}
