import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { type Meeting, type MeetingRead } from "../../data/meetings";
import { practicumInstant, practicumTime } from "../../data/date";
import { includesDay, useAssignments, useProjects } from "../../data/projects";
import { useTeams } from "../../data/teams";
import { api, useSave, useToday } from "../../data/api";
import styles from "./meeting-dialog.module.css";

type Props = {
  meeting?: Meeting;
  onClose: () => void;
  onSave: (date: string, row: MeetingRead) => void;
};

export function MeetingDialog({ meeting, onClose, onSave }: Props) {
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
        title: String(data.get("title")).trim(),
        description: String(data.get("description")),
        starts_at: practicumInstant(date, start),
        ends_at: end ? practicumInstant(lastDay, end) : null,
        location: String(data.get("location") ?? "").trim(),
        project_team_id: Number(assignment) || null,
        version: meeting?.version,
      };
      return api<MeetingRead>(
        meeting ? "/meetings/" + meeting.id : "/teams/" + team + "/meetings",
        meeting ? "PATCH" : "POST",
        payload,
      );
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
          if (!invalidTime && team && !save.isPending)
            save.mutate(new FormData(e.currentTarget));
        }}
      >
        <header>
          <h2 id="meeting-editor-title">
            {meeting ? "Изменить встречу" : "Создать встречу"}
          </h2>
          {teams.length > 0 && (
            <button type="submit" disabled={save.isPending}>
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
            </div>
            {end && (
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
                    {item.name} · №{item.slug}
                  </option>
                ))}
              </select>
            </label>
            {team &&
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
