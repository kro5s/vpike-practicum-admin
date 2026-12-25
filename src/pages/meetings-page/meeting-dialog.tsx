import { FormBoundary } from "../../components/loading";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type { MeetingRead } from "../../data/meetings";
import {
  ScheduleFields,
  resolveSchedule,
  type Schedule,
} from "./schedule-fields";
import { practicumTime } from "../../data/date";
import { includesDay, useAssignments } from "../../data/projects";
import { useTeams } from "../../data/teams";
import { api, useSave, useToday } from "../../data/api";
import styles from "./meeting-dialog.module.css";

type Props = {
  onClose: () => void;
  onSave: (date: string) => void;
};

export function MeetingDialog(props: Props) {
  return (
    <FormBoundary onClose={props.onClose}>
      <LoadedForm {...props} />
    </FormBoundary>
  );
}
function LoadedForm({ onClose, onSave }: Props) {
  const client = useQueryClient();
  const [interval, setIntervalDays] = useState(0);
  const [partial, setPartial] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const teams = useTeams();
  const assignments = useAssignments();
  const today = useToday();
  const [schedule, setSchedule] = useState<Schedule>({
    teamSlug: "",
    date: today,
    start: "16:00",
    end: "17:00",
    endDate: today,
    project_team_id: null,
  });
  const options = resolveSchedule(schedule, assignments);
  const team = schedule.teamSlug;

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  const save = useSave(
    async (data: FormData) => {
      const { payload: times, selected } = options;
      if (!times)
        throw new Error("Проверьте время встречи и назначение команды.");
      const payload = {
        ...times,
        title:
          "Встреча · " + teams.find((t) => t.slug === team)!.name.slice(0, 185),
        description: "",
        location: String(data.get("location") ?? "").trim(),
      };
      const count = interval ? Number(data.get("count")) : 1;
      const shift = (value: string, index: number) =>
        new Date(Date.parse(value) + index * interval * 86400000).toISOString();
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
    (row) => onSave(practicumTime(row.starts_at).date),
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
          if (options.payload && !partial && !save.isPending)
            save.mutate(new FormData(e.currentTarget));
        }}
      >
        <header>
          <h2 id="meeting-editor-title">Создать встречу</h2>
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
            <ScheduleFields
              value={schedule}
              options={options}
              onChange={(patch) => setSchedule({ ...schedule, ...patch })}
              repeat={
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
              }
            >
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
            </ScheduleFields>
            <label>
              Место проведения
              <input
                name="location"
                maxLength={20000}
                placeholder="Ссылка или адрес встречи"
              />
            </label>
          </>
        )}
      </form>
    </dialog>
  );
}
