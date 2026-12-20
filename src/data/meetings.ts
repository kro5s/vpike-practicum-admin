import { useList, useMe, useResource } from "./api";
import { dateKey } from "./date";
import { localKey, readLocal } from "./local";
import { useTeams, type Team } from "./teams";
import { useProjects, type Project } from "./projects";

export type MeetingStatus =
  "completed" | "inProgress" | "scheduled" | "canceled";

export type MeetingTask = { title: string; owner: string; done?: boolean };

export const statusLabels: Record<MeetingStatus, string> = {
  completed: "Проведена",
  inProgress: "Встреча началась",
  scheduled: "Запланирована",
  canceled: "Отменена",
};

export type Meeting = {
  id: string;
  title: string;
  ktalk: string | null;
  date: string;
  start: string;
  end: string;
  teamSlug: string;
  team: string;
  university: string;

  project: string;
  curators: string[];
  status: MeetingStatus;
  mine: boolean;
  location: string;
  previousTasks: MeetingTask[];
  tasks?: MeetingTask[];
  description?: string;
  minutes?: string;
  attendance?: Record<string, boolean>;

  students: { name: string; role: string }[];
};

export { dateKey };
export type MeetingRead = {
  id: number;
  team_id: number;
  starts_at: string;
  title: string;
  description: string;
  ktalk_url: string | null;
};
type Extras = Pick<
  Meeting,
  | "status"
  | "location"
  | "end"
  | "minutes"
  | "attendance"
  | "tasks"
  | "previousTasks"
>;
export function saveExtras(user: number, id: string, extras: Partial<Extras>) {
  const key = localKey(user, "meeting", id);
  localStorage.setItem(
    key,
    JSON.stringify({ ...readLocal(key, {}), ...extras }),
  );
}
function meetingView(
  row: MeetingRead,
  user: number,
  team: Team | undefined,
  projects: Project[],
): Meeting {
  const date = new Date(row.starts_at);
  const related = projects.filter((p) =>
    team?.projectIds.includes(Number(p.slug)),
  );
  const extras = readLocal<Partial<Extras>>(
    localKey(user, "meeting", row.id),
    {},
  );
  return {
    id: String(row.id),
    title: row.title,
    description: row.description,
    ktalk: row.ktalk_url,
    date: dateKey(date),
    start: date.toTimeString().slice(0, 5),
    end: extras.end ?? "",
    teamSlug: String(row.team_id),
    team: team?.name ?? "—",
    university: team?.university ?? "—",

    project: team?.project ?? "—",
    curators: [...new Set(related.flatMap((p) => p.curators))],
    mine: related.some((p) => p.mine),
    students: [],
    status: "scheduled",
    previousTasks: [],
    location: "",
    ...extras,
  };
}
export function useMeetings(filters: Record<string, string> = {}) {
  const user = useMe();
  const teams = useTeams();
  const projects = useProjects();
  const rows = useList<MeetingRead>(
    "/meetings?" + new URLSearchParams(filters),
  );
  return rows.map((r) =>
    meetingView(
      r,
      user.id,
      teams.find((t) => t.slug === String(r.team_id)),
      projects,
    ),
  );
}
export function useMeeting(id: number) {
  const user = useMe();
  const row = useResource<MeetingRead>("/meetings/" + id);
  const teams = useTeams();
  const projects = useProjects();
  return meetingView(
    row,
    user.id,
    teams.find((t) => t.slug === String(row.team_id)),
    projects,
  );
}
export function meetingsOn(list: Meeting[], date: string) {
  return list.filter((m) => m.date === date);
}
