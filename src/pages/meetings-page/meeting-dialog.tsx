import { useEffect, useRef, useState } from "react";
import { dateKey, type Meeting } from "../../data/meetings";
import { readTeams } from "../../data/teams";
import { readProjects } from "../../data/projects";
import styles from "./meeting-dialog.module.css";

type Props = {
  meeting?: Meeting;
  onClose: () => void;
  onSave: (meeting: Meeting) => void;
};

export function MeetingDialog({ meeting, onClose, onSave }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [teams] = useState(readTeams);
  const [start, setStart] = useState(meeting?.start ?? "16:00");
  const [end, setEnd] = useState(meeting?.end ?? "17:00");

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const team = teams.find((item) => item.slug === data.get("team"));
    if (!team) return;
    const project = readProjects().find((item) =>
      item.teamsByPeriod.some(
        (term) => term.active && term.teams.includes(team.name),
      ),
    );
    const sameTeam = meeting?.teamSlug === team.slug;
    onSave({
      id: meeting?.id ?? crypto.randomUUID(),
      date: String(data.get("date")),
      start,
      end,
      repeatDays: meeting?.repeatDays ?? Number(data.get("repeat")),
      teamSlug: team.slug,
      team: team.name,
      university: team.university,
      projectSlug: sameTeam ? meeting.projectSlug : (project?.slug ?? ""),
      project: sameTeam ? meeting.project : (project?.name ?? team.project),
      curators: sameTeam ? meeting.curators : (project?.curators ?? []),
      status: "scheduled",
      mine: meeting?.mine ?? true,
      location: String(data.get("location")).trim(),
      previousTasks: sameTeam ? meeting.previousTasks : [],
      students: sameTeam
        ? meeting.students
        : (team.roster?.map(({ name, role }) => ({ name, role })) ?? []),
    });
  }

  return (
    <dialog
      className={styles.dialog}
      ref={dialog}
      onCancel={onClose}
      aria-labelledby="meeting-editor-title"
    >
      <form onSubmit={save}>
        <header>
          <h2 id="meeting-editor-title">
            {meeting ? "Изменить встречу" : "Создать встречу"}
          </h2>
          <button type="submit">Сохранить и закрыть</button>
          <button type="button" onClick={onClose}>
            Закрыть
          </button>
        </header>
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
              required
            />
          </label>
          {!meeting && (
            <label>
              Повтор
              <select name="repeat" defaultValue="0">
                <option value="0">никогда</option>
                <option value="7">еженедельно</option>
                <option value="14">каждые две недели</option>
              </select>
            </label>
          )}
        </div>
        <label>
          Команда
          <select name="team" required defaultValue={meeting?.teamSlug ?? ""}>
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
