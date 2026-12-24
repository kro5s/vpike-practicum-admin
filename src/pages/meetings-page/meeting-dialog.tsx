import { FormBoundary } from "../../components/loading";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { type Meeting, type MeetingRead } from "../../data/meetings";
import { practicumInstant, practicumTime } from "../../data/date";
import { includesDay, useAssignments, useProjects } from "../../data/projects";
import { useTeams } from "../../data/teams";
import { api, useSave, useToday } from "../../data/api";
import styles from "./meeting-dialog.module.css";

type Props = {
  meeting?: Meeting;
  editText?: boolean;
  onClose: () => void;
  onSave: (date: string, row: MeetingRead) => void;
};

export function MeetingDialog(props: Props) {
  return (
    <FormBoundary onClose={props.onClose}>
      <LoadedForm {...props} />
    </FormBoundary>
  );
}
function LoadedForm({ meeting, editText, onClose, onSave }: Props) {
  const client = useQueryClient();
  const [interval, setIntervalDays] = useState(0);
  const [partial, setPartial] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const teams = useTeams();
  const projects = useProjects();
  const assignments = useAssignments();
  const today = useToday();
  const [team, setTeam] = useState(meeting?.teamSlug ?? "");
  const [date, setDate] = useState(meeting?.date ?? today);
  const [start, setStart] = useState(meeting?.start ?? "16:00");
  const [end, setEnd] = useState(meeting?.end ?? "17:00");
  const [otherDay, setOtherDay] = useState(
    !!meeting && meeting.endDate !== meeting.date,
  );
  const [endDate, setEndDate] = useState(meeting?.endDate ?? today);
  const [chosen, setChosen] = useState(String(meeting?.project_team_id ?? ""));
  const candidates = assignments.filter(
    (a) => a.team_id === Number(team) && includesDay(a, date),
  );
  const assignment =
    candidates.length === 1
      ? String(candidates[0].id)
      : candidates.some((a) => String(a.id) === chosen)
        ? chosen
        : "";
  const lastDay = otherDay ? endDate : date;
  const invalidTime = !!(
    date &&
    start &&
    end &&
    lastDay &&
    lastDay + end <= date + start
  );

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  const save = useSave(
    async (data: FormData) => {
      const payload = {
        title:
          String(data.get("title") ?? "").trim() ||
          meeting?.title ||
          "Встреча · " + teams.find((t) => t.slug === team)!.name.slice(0, 185),
        description: String(
          data.get("description") ?? meeting?.description ?? "",
        ),
        starts_at: practicumInstant(date, start),
        ends_at: end ? practicumInstant(lastDay, end) : null,
        location: String(data.get("location") ?? "").trim(),
        project_team_id: Number(assignment) || null,
        version: meeting?.version,
      };
      if (meeting)
        return api<MeetingRead>("/meetings/" + meeting.id, "PATCH", payload);
      const count = interval ? Number(data.get("count")) : 1;
      const shift = (value: string, index: number) =>
        new Date(Date.parse(value) + index * interval * 86400000).toISOString();
      const selected = candidates.find((a) => String(a.id) === assignment);
      if (
        selected &&
        !includesDay(
          selected,
          practicumTime(shift(payload.starts_at, count - 1)).date,
        )
      )
        throw new Error(
          "Последняя встреча выходит за период проекта. Уменьшите число встреч.",
        );
      // The API stores each occurrence separately. Never silently retry a partially saved group.
      const created: MeetingRead[] = [];
      try {
        for (let i = 0; i < count; i++) {
          created.push(
            await api<MeetingRead>("/teams/" + team + "/meetings", "POST", {
              ...payload,
              starts_at: shift(payload.starts_at, i),
              ends_at: payload.ends_at ? shift(payload.ends_at, i) : null,
            }),
          );
        }
      } catch (error) {
        if (!created.length) throw error;
        setPartial(created.length);
        await client.invalidateQueries({ queryKey: ["api"] });
        throw new Error(
          `Создано встреч: ${created.length} из ${count}. Закройте окно и проверьте календарь перед повторной попыткой.`,
        );
      }
      return created[0];
    },
    (row) => onSave(practicumTime(row.starts_at).date, row),
  );
  return (
    <dialog
      className={styles.dialog}
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!save.isPending) onClose();
      }}
      aria-labelledby="meeting-editor-title"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalidTime && team && !partial && !save.isPending)
            save.mutate(new FormData(e.currentTarget));
        }}
      >
        <header>
          <h2 id="meeting-editor-title">
            {meeting ? "Изменить встречу" : "Создать встречу"}
          </h2>
          {teams.length > 0 && (
            <button type="submit" disabled={save.isPending || !!partial}>
              Сохранить и закрыть
            </button>
          )}
          <button type="button" disabled={save.isPending} onClick={onClose}>
            Закрыть
          </button>
        </header>
        {!teams.length ? (
          <p>
            Сначала создайте команду для встречи.{" "}
            <Link to="/teams?create=1">Создать команду</Link>
          </p>
        ) : (
          <>
            {save.error && <p role="alert">{save.error.message}</p>}
            {editText && <MeetingText meeting={meeting} />}
            <div className={styles.fields}>
              <label>
                Дата встречи
                <input
                  type="date"
                  name="date"
                  value={date}
                  required
                  onChange={(event) => {
                    setDate(event.target.value);
                    setChosen("");
                  }}
                />
              </label>
              <label>
                Время начала
                <input
                  type="time"
                  name="start"
                  value={start}
                  onChange={(event) => {
                    const time = event.target.value;
                    setStart(time);
                    if (time && !otherDay) {
                      const hour = Number(time.slice(0, 2)) + 1;
                      setEnd(
                        hour < 24
                          ? String(hour).padStart(2, "0") + time.slice(2)
                          : "",
                      );
                    }
                  }}
                  required
                />
              </label>
              <label>
                Время окончания
                <input
                  type="time"
                  name="end"
                  value={end}
                  aria-invalid={invalidTime}
                  onChange={(event) => setEnd(event.target.value)}
                />
              </label>
              {!meeting && (
                <label>
                  Повтор
                  <span className={styles.repeat}>
                    <span aria-hidden="true">
                      {interval === 7
                        ? "еженедельно"
                        : interval === 14
                          ? "каждые две недели"
                          : "никогда"}
                    </span>
                    <select
                      aria-label="Повтор"
                      value={interval}
                      onChange={(e) => setIntervalDays(Number(e.target.value))}
                    >
                      <option value={0}>никогда</option>
                      <option value={7}>еженедельно</option>
                      <option value={14}>каждые две недели</option>
                    </select>
                  </span>
                </label>
              )}
            </div>
            {interval > 0 && (
              <label>
                Всего встреч, включая первую
                <input
                  type="number"
                  name="count"
                  min={2}
                  max={52}
                  required
                  defaultValue={2}
                />
                <small>
                  Каждая встреча сохраняется и редактируется отдельно.
                </small>
              </label>
            )}
            {end && (otherDay || invalidTime) && (
              <label className={styles.otherDay}>
                <input
                  type="checkbox"
                  checked={otherDay}
                  onChange={(event) => {
                    setOtherDay(event.target.checked);
                    if (event.target.checked && date) {
                      setEndDate(
                        new Date(Date.parse(date) + 86400000)
                          .toISOString()
                          .slice(0, 10),
                      );
                    }
                  }}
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
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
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
                disabled={!!meeting}
                name="team"
                required
                value={team}
                onChange={(e) => {
                  setTeam(e.target.value);
                  setChosen("");
                }}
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
            {(candidates.length > 1 ||
              (meeting && candidates[0]?.id !== meeting.project_team_id)) &&
              team &&
              date &&
              (candidates.length ? (
                <label>
                  Проект и период
                  <select
                    name="project_team_id"
                    value={assignment}
                    onChange={(e) => setChosen(e.target.value)}
                    required
                  >
                    <option value="" disabled>
                      Выберите назначение на дату встречи
                    </option>
                    {candidates.map((a) => (
                      <option key={a.id} value={a.id}>
                        {
                          projects.find((p) => Number(p.slug) === a.project_id)
                            ?.name
                        }{" "}
                        · {a.period_name} · №{a.id}
                      </option>
                    ))}
                  </select>
                  {candidates.length > 1 && !assignment && (
                    <small>У команды несколько проектов. Выберите один.</small>
                  )}
                </label>
              ) : (
                <small>
                  На эту дату нет назначения. Встреча будет без проекта.
                </small>
              ))}
            <label>
              Место проведения
              <input
                name="location"
                maxLength={20000}
                placeholder="Ссылка или адрес встречи"
                defaultValue={meeting?.location}
              />
            </label>
          </>
        )}
      </form>
    </dialog>
  );
}

function MeetingText({ meeting }: { meeting?: Meeting }) {
  return (
    <>
      <label>
        Название
        <input
          required
          name="title"
          pattern=".*\S.*"
          maxLength={200}
          defaultValue={meeting?.title}
        />
      </label>
      <label>
        Описание
        <input
          name="description"
          maxLength={20000}
          defaultValue={meeting?.description}
        />
      </label>
    </>
  );
}
