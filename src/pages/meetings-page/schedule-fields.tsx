import type { ReactNode } from "react";
import { includesDay, useProjects, type Assignment } from "../../data/projects";
import { useTeams } from "../../data/teams";
import { practicumInstant } from "../../data/date";
import type { Meeting } from "../../data/meetings";
import styles from "./meeting-dialog.module.css";

export type Schedule = Pick<
  Meeting,
  "teamSlug" | "date" | "start" | "end" | "endDate" | "project_team_id"
>;

export function resolveSchedule(value: Schedule, assignments: Assignment[]) {
  const { teamSlug, date, start, end, endDate, project_team_id } = value;
  const candidates = assignments.filter(
    (a) => a.team_id === Number(teamSlug) && includesDay(a, date),
  );
  const selected =
    candidates.length === 1
      ? candidates[0]
      : candidates.find((a) => a.id === project_team_id);
  const invalidTime = !!(
    date &&
    start &&
    end &&
    endDate &&
    endDate + end <= date + start
  );
  const valid =
    teamSlug &&
    date &&
    start &&
    (!end || endDate) &&
    !invalidTime &&
    (!candidates.length || selected);
  const payload = valid
    ? {
        starts_at: practicumInstant(date, start),
        ends_at: end ? practicumInstant(endDate, end) : null,
        project_team_id: selected?.id ?? null,
      }
    : null;
  return { candidates, selected, invalidTime, payload };
}

export function ScheduleFields({
  value,
  options,
  onChange,
  repeat,
  children,
}: {
  value: Schedule;
  options: ReturnType<typeof resolveSchedule>;
  onChange: (patch: Partial<Schedule>) => void;
  repeat?: ReactNode;
  children?: ReactNode;
}) {
  const teams = useTeams();
  const projects = useProjects();
  const { teamSlug, date, start, end, endDate } = value;
  const otherDay = endDate !== date;
  const { candidates, selected, invalidTime } = options;
  return (
    <>
      <div className={styles.fields}>
        <label>
          Дата встречи
          <input
            type="date"
            name="date"
            value={date}
            required
            onChange={(event) => {
              const next = event.target.value;
              onChange({ date: next, endDate: otherDay ? endDate : next });
            }}
          />
        </label>
        <label>
          Время начала
          <input
            type="time"
            name="start"
            value={start}
            required
            onChange={(event) => {
              const time = event.target.value;
              if (repeat && time && !otherDay) {
                const hour = Number(time.slice(0, 2)) + 1;
                onChange({
                  start: time,
                  end:
                    hour < 24
                      ? String(hour).padStart(2, "0") + time.slice(2)
                      : "",
                });
              } else onChange({ start: time });
            }}
          />
        </label>
        <label>
          Время окончания
          <input
            type="time"
            name="end"
            value={end}
            aria-invalid={invalidTime}
            onChange={(event) => onChange({ end: event.target.value })}
          />
        </label>
        {repeat}
      </div>
      {children}
      {end && date && (!repeat || otherDay || invalidTime) && (
        <label className={styles.otherDay}>
          <input
            type="checkbox"
            checked={otherDay}
            onChange={(e) =>
              onChange({
                endDate: e.target.checked
                  ? new Date(Date.parse(date) + 86400000)
                      .toISOString()
                      .slice(0, 10)
                  : date,
              })
            }
          />
          Окончание в другой день
        </label>
      )}
      {end && otherDay && (
        <label>
          Дата окончания
          <input
            type="date"
            name="endDate"
            value={endDate}
            required
            onChange={(e) => onChange({ endDate: e.target.value })}
          />
        </label>
      )}
      {invalidTime && (
        <p role="alert">
          Окончание встречи должно быть позже начала. Исправьте время или
          выберите другой день.
        </p>
      )}
      <label>
        Команда
        <select
          name="team"
          required
          value={teamSlug}
          onChange={(e) =>
            onChange({ teamSlug: e.target.value, project_team_id: null })
          }
        >
          <option disabled value="">
            Выберите команду
          </option>
          {teams.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.name}
              {teams.some(
                (t) => t.name === item.name && t.slug !== item.slug,
              ) && ` · №${item.slug}`}
            </option>
          ))}
        </select>
      </label>
      {teamSlug &&
        date &&
        (!repeat || candidates.length > 1) &&
        (candidates.length ? (
          <label>
            Проект и период
            <select
              name="project_team_id"
              value={selected?.id ?? ""}
              required
              onChange={(e) =>
                onChange({ project_team_id: Number(e.target.value) })
              }
            >
              <option value="" disabled>
                Выберите назначение на дату встречи
              </option>
              {candidates.map((a) => (
                <option key={a.id} value={a.id}>
                  {projects.find((p) => Number(p.slug) === a.project_id)?.name}{" "}
                  · {a.period_name} · №{a.id}
                </option>
              ))}
            </select>
            {!selected && (
              <small>У команды несколько проектов. Выберите один.</small>
            )}
          </label>
        ) : (
          <small>На эту дату нет назначения. Встреча будет без проекта.</small>
        ))}
    </>
  );
}
