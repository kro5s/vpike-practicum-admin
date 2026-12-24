import {
  useRows,
  useList,
  useOverview,
  type Page,
  type University,
} from "./api";
import type { Assignment } from "./projects";
import { studentRole, type StudentRead } from "./students";
import type { MeetingRead } from "./meetings";
export type Member = {
  studentId: number;
  membershipId?: number;
  name: string;
  group: string;
  role: string;
  university: string;
  practices: string[];
  current: boolean;
};
type Summary = Assignment & { project_title: string };
type TeamRead = { id: number; name: string; university_id: number | null };
export type TeamRow = TeamRead & {
  universities: University[];
  members_count: number;
  active_projects: Summary[];
  status: string;
};
export function teamView(t: TeamRow) {
  const university =
    t.universities.find((u) => u.id === t.university_id) ??
    (t.university_id == null && t.universities.length === 1
      ? t.universities[0]
      : undefined);
  return {
    slug: String(t.id),
    name: t.name,
    universityId: t.university_id,
    university: university?.name || "—",
    members: t.members_count,
    project: t.active_projects.map((p) => p.project_title).join(", ") || "—",
    projectIds: t.active_projects.map((p) => p.project_id),
    active: t.status === "active",
  };
}
export type Team = ReturnType<typeof teamView>;
export function useTeamRows(mine = false) {
  return useRows<TeamRow>(
    "/pages/teams" + (mine ? "?mine_only=true" : ""),
  )?.map(teamView);
}
export function useTeams(mine = false) {
  return useList<TeamRow>("/pages/teams" + (mine ? "?mine_only=true" : "")).map(
    teamView,
  );
}
type Roster = {
  id: number;
  student: StudentRead;
  university: University;
  role: string;
  other_practicums: { project_title: string; period_name: string }[];
  is_current: boolean;
};
type Overview = {
  team: TeamRead;
  as_of: string;
  universities: University[];
  projects: Page<Summary>;
  members: Page<Roster>;
  next_meeting: MeetingRead | null;
};
export function useTeam(id: number, assignment?: number) {
  const data = useOverview<Overview>(
    `/teams/${id}/overview` +
      (assignment ? "?project_team_id=" + assignment : ""),
    { projects: "projects_offset", members: "members_offset" },
  );
  const active = data.projects.items.filter(
    (p) =>
      p.status === "active" &&
      p.starts_on <= data.as_of &&
      (!p.ends_on || p.ends_on >= data.as_of),
  );
  // A student can return after a break within the same assignment. There
  // is still only one grade per student and checkpoint.
  const rosterByStudent = new Map<number, Member>();
  for (const m of data.members.items) {
    const previous = rosterByStudent.get(m.student.id);
    const roles = new Set(previous?.role.split(", "));
    roles.add(studentRole(m.role));
    if (roles.size > 1) roles.delete("—");
    rosterByStudent.set(m.student.id, {
      membershipId: m.id,
      studentId: m.student.id,
      name: m.student.full_name,
      group: m.student.study_group,
      university: m.university.name,
      role: [...roles].join(", "),
      current: m.is_current || !!previous?.current,
      practices: [
        ...new Set(
          m.other_practicums.map(
            (p) => p.project_title + " · " + p.period_name,
          ),
        ),
      ],
    });
  }
  const roster = [...rosterByStudent.values()];
  return {
    ...teamView({
      ...data.team,
      universities: data.universities,
      members_count: roster.length,
      active_projects: active,
      status: active.length ? "active" : "inactive",
    }),
    roster,
    history: data.projects.items,
    next: data.next_meeting,
    asOf: data.as_of,
  };
}
export type TeamDetail = ReturnType<typeof useTeam>;
export function getRoster(team: TeamDetail) {
  return team.roster;
}
