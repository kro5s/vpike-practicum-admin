import { useList, type University } from "./api";
export type Student = ReturnType<typeof studentView>;
export type StudentRead = {
  id: number;
  full_name: string;
  study_group: string;
  university_id: number;
  first_name?: string | null;
  last_name?: string | null;
  middle_name?: string | null;
};
export type Membership = {
  team_id: number;
  team_name: string;
  role: string;
  projects: { project_title: string }[];
};
export type StudentRow = StudentRead & {
  university: University;
  current_memberships: Membership[];
  periods: {
    project_team_id: number;
    period_name: string;
    team_id: number;
    team_name: string;
  }[];
};
export function studentView(row: StudentRow) {
  const memberships = row.current_memberships;
  return {
    id: row.id,
    name: row.full_name,
    group: row.study_group,
    university: row.university.name,
    universityId: row.university_id,
    first: row.first_name,
    last: row.last_name,
    middle: row.middle_name,
    team: memberships.map((m) => m.team_name).join(", ") || "—",
    role: memberships.map((m) => studentRole(m.role)).join(", ") || "—",
    teams: memberships.map((m) => m.team_name),
    teamIds: memberships.map((m) => m.team_id),
    history: row.periods,
    terms: [...new Set(row.periods.map((p) => p.period_name))],
  };
}
export function useStudents() {
  return useList<StudentRow>("/pages/students").map(studentView);
}
export function studentRole(role: string) {
  if (role.trim().toLowerCase() === "member") return "—";
  return role === "Backend" || role === "Frontend"
    ? `${role}-разработчик`
    : role;
}
