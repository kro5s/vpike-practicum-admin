import { useEffect, useRef, useState } from "react";
import { dateKey, type Meeting } from "../../data/meetings";
import { useTeams } from "../../data/teams";
import { api, useSave, useMe } from "../../data/api";
import { saveExtras, type MeetingRead } from "../../data/meetings";
import styles from "./meeting-dialog.module.css";

type Props = {
  meeting?: Meeting;
  onClose: () => void;
  onSave: (date: string) => void;
};

export function MeetingDialog({ meeting, onClose, onSave }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const teams = useTeams();
  const user = useMe();
  const [start, setStart] = useState(meeting?.start ?? "16:00");
  const [end, setEnd] = useState(meeting?.end ?? "17:00");

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const save = useSave(async (data: FormData) => {
    const date = String(data.get("date"));
    const payload = {
      title: String(data.get("title")).trim(),
      description: String(data.get("description")),
      starts_at: new Date(date + "T" + start).toISOString(),
    };
    const row = await api<MeetingRead>(
      meeting
        ? "/meetings/" + meeting.id
        : "/teams/" + Number(data.get("team")) + "/meetings",
      meeting ? "PATCH" : "POST",
      payload,
    );
    saveExtras(user.id, String(row.id), {
      location: String(data.get("location") ?? "").trim(),
      end,
    });
    return date;
  }, onSave);
  return (
    <dialog
      className={styles.dialog}
      ref={dialog}
      onCancel={onClose}
      aria-labelledby="meeting-editor-title"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(new FormData(e.currentTarget));
        }}
      >
        <header>
          <h2 id="meeting-editor-title">
            {meeting ? "Изменить встречу" : "Создать встречу"}
          </h2>
          <button type="submit" disabled={save.isPending}>
            Сохранить и закрыть
          </button>
          <button type="button" onClick={onClose}>
            Закрыть
          </button>
        </header>
        {save.error && <p role="alert">{save.error.message}</p>}
        <label>
          Название
          <input
            required
            name="title"
            maxLength={200}
            defaultValue={meeting?.title}
          />
        </label>
        <label>
          Описание
          <input name="description" defaultValue={meeting?.description} />
        </label>
        <small>
          Время окончания и место сохраняются только в этом браузере.
        </small>
        <div className={styles.fields}>
          <label>
            Дата встречи
            <input
              type="date"
              name="date"
              defaultValue={meeting?.date ?? dateKey(new Date())}
              required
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
                if (time)
                  setEnd(
                    String((Number(time.slice(0, 2)) + 1) % 24).padStart(
                      2,
                      "0",
                    ) + time.slice(2),
                  );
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
              onChange={(event) => setEnd(event.target.value)}
            />
          </label>
        </div>
        <label>
          Команда
          <select
            disabled={!!meeting}
            name="team"
            required
            defaultValue={meeting?.teamSlug ?? ""}
          >
            <option disabled value="">
              Выберите команду
            </option>
            {teams.map((team) => (
              <option key={team.slug} value={team.slug}>
                {team.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Место проведения
          <input
            name="location"
            placeholder="Ссылка или адрес встречи"
            defaultValue={meeting?.location}
          />
        </label>
      </form>
    </dialog>
  );
}
