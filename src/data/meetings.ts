import { useRows, api, useResource, useSave } from "./api";
import { practicumTime } from "./date";
import { useQuery } from "@tanstack/react-query";

export const statusLabels = {
  completed: "Проведена",
  inProgress: "Встреча началась",
  scheduled: "Запланирована",
  canceled: "Отменена",
};
export type MeetingStatus = keyof typeof statusLabels;
type Participant = { student_id?: number | null; account_id?: number | null };
export type MeetingTask = Participant & {
  id?: number;
  meeting_id: number;
  title: string;
  owner_name: string | null;
  role: string | null;
  done: boolean;
};
export type SavedTask = MeetingTask & { id: number };
export type MeetingRead = {
  id: number;
  version: number;
  team_id: number;
  project_team_id: number | null;
  project_title: string | null;
  mine: boolean;
  status: MeetingStatus;
  starts_at: string;
  ends_at: string | null;
  location: string;
  title: string;
  description: string;
  minutes: string;
  ktalk_url: string | null;
  students: {
    student_id: number;
    full_name: string;
    study_group: string;
    university_name: string;
    role: string;
  }[];
  curators: { account_id: number; full_name: string }[];
  attendance: (Participant & { present: boolean })[];
  tasks: SavedTask[];
  previous_tasks: SavedTask[];
};

export function participantKey(person: Participant) {
  if (person.student_id != null) return "student:" + person.student_id;
  if (person.account_id != null) return "account:" + person.account_id;
  return "";
}

export function participantIds(person: Participant) {
  if (person.student_id != null) return { student_id: person.student_id };
  if (person.account_id != null) return { account_id: person.account_id };
  return {};
}

export function taskPayload({ id, title, done, ...owner }: MeetingTask) {
  return { id, title, done, ...participantIds(owner) };
}

type Roster = Pick<MeetingRead, "students" | "curators" | "previous_tasks">;

function rosterView(row: Roster) {
  const students = row.students.map((s) => ({
    ...s,
    key: participantKey(s),
    label: [
      s.full_name,
      s.study_group,
      s.university_name,
      "#" + s.student_id,
    ].join(" · "),
  }));
  const curators = row.curators.map((c) => ({
    ...c,
    key: participantKey(c),
    label: c.full_name + " · куратор #" + c.account_id,
    role: "Куратор",
  }));
  return { students, curators, previous_tasks: row.previous_tasks };
}

export function useMeetingPreview(
  meetingId: number,
  teamSlug: string,
  schedule: { starts_at: string; project_team_id: number | null } | null,
) {
  const params = new URLSearchParams({ meeting_id: String(meetingId) });
  if (schedule) {
    params.set("starts_at", schedule.starts_at);
    if (schedule.project_team_id)
      params.set("project_team_id", String(schedule.project_team_id));
  }
  const path = `/teams/${teamSlug}/meeting-preview?${params}`;
  return useQuery({
    queryKey: ["api", path],
    queryFn: ({ signal }) => api<Roster>(path, "GET", undefined, signal),
    select: rosterView,
    enabled: !!schedule,
  });
}

export function meetingView(row: MeetingRead, team: string) {
  const start = practicumTime(row.starts_at);
  const end = row.ends_at && practicumTime(row.ends_at);
  return {
    ...row,
    team,
    teamSlug: String(row.team_id),
    project: row.project_title ?? "Без привязки к проекту",
    date: start.date,
    start: start.time,
    end: end ? end.time : "",
    endDate: end ? end.date : start.date,
    ...rosterView(row),
    marks: Object.fromEntries(
      row.attendance.map((a) => [participantKey(a), a.present]),
    ),
  };
}

export type Meeting = ReturnType<typeof meetingView>;

export function useMeetingRows(filters: Record<string, string> = {}) {
  const rows = useRows<MeetingRead & { team_name: string }>(
    "/meetings?" + new URLSearchParams(filters),
  );
  return rows?.map((r) => meetingView(r, r.team_name));
}
export function useMeeting(id: number) {
  const row = useResource<MeetingRead>("/meetings/" + id);
  const team = useResource<{ name: string }>("/teams/" + row.team_id);
  return meetingView(row, team.name);
}

export function useToggleTask() {
  return useSave(
    (task: SavedTask) =>
      api<SavedTask>("/meeting-tasks/" + task.id, "PATCH", {
        done: !task.done,
      }),
    () => {},
  );
}

export function meetingsOn(list: Meeting[], date: string) {
  return list.filter((m) => m.date === date);
}
