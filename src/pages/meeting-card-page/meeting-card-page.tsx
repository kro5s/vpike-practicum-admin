import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import {
  useMeeting,
  useToggleTask,
  participantIds,
  taskPayload,
  type MeetingRead,
  statusLabels,
  type Meeting,
  type MeetingTask,
  type MeetingStatus,
} from "../../data/meetings";
import { api, refreshAfterWrite, useSave } from "../../data/api";
import { studentRole } from "../../data/students";
import { useDocumentTitle } from "../../hooks/use-document-title";
import { useUnsavedChanges } from "../../hooks/use-unsaved-changes";
import { MeetingDialog } from "../meetings-page/meeting-dialog";
import calendar from "../meetings-page/meetings-page.module.css";
import styles from "./meeting-card-page.module.css";

export function MeetingCardPage() {
  const { meetingId } = useParams();
  const meeting = useMeeting(Number(meetingId));
  return <MeetingDrawer key={meeting.id} current={meeting} />;
}

type Draft = Omit<Meeting, "tasks"> & { tasks: MeetingTask[] };

function MeetingDrawer({ current }: { current: Meeting }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const drawer = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<Meeting | null>(null);
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState("");
  const meeting = draft ?? current;
  const { status, tasks, marks } = meeting;
  const participants = [...meeting.curators, ...meeting.students];
  const started = status === "inProgress";
  const path = "/meetings/" + meeting.id;
  const client = useQueryClient();
  const dirty = !!draft || !!title.trim();
  const allowClose = useUnsavedChanges(dirty);

  useDocumentTitle(`Встреча · ${meeting.team}`);
  useEffect(() => {
    const modal = drawer.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  function close() {
    navigate("/meetings", { state: { mode: state?.mode, date: meeting.date } });
  }
  function updateCache(row: MeetingRead) {
    // Don't roll back a newer version received during invalidation.
    client.setQueryData<MeetingRead>(["api", path], (old) =>
      old && old.version > row.version ? old : row,
    );
  }
  const remove = useMutation({
    mutationFn: () => api(path, "DELETE"),
    onSuccess: async () => {
      allowClose();
      client.removeQueries({ queryKey: ["api", path] });
      await refreshAfterWrite(client);
      close();
    },
  });
  const room = useSave(
    () => api<MeetingRead>(path + "/ktalk-room", "PUT"),
    updateCache,
  );
  const toggle = useToggleTask();

  function newTask(): MeetingTask {
    const person = participants.find((p) => p.key === owner);
    return {
      ...participantIds(person ?? {}),
      title: title.trim(),
      done: false,
      owner_name: person?.full_name ?? null,
      role: person?.role ?? null,
      meeting_id: meeting.id,
    };
  }
  function clearTask() {
    setTitle("");
    setOwner("");
  }
  function addTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    setDraft({ ...meeting, tasks: [...tasks, newTask()] });
    clearTask();
  }
  const save = useSave(
    (next: MeetingStatus) =>
      api<MeetingRead>(path, "PATCH", {
        version: meeting.version,
        status: next,
        ...(started && {
          minutes: meeting.minutes,
          description: meeting.description,
          location: meeting.location.trim(),
          attendance: participants.flatMap((p) =>
            marks[p.key] == null
              ? []
              : [{ ...participantIds(p), present: marks[p.key] }],
          ),
          tasks: (title.trim() ? [...tasks, newTask()] : tasks).map(
            taskPayload,
          ),
        }),
      }),
    (row) => {
      updateCache(row);
      clearTask();
      setDraft(null);
      if (row.status === "completed") {
        allowClose();
        close();
      }
    },
  );
  const pending =
    save.isPending || room.isPending || remove.isPending || toggle.isPending;

  function attendanceField(person: (typeof participants)[number]) {
    const present = marks[person.key];
    const label =
      present == null ? "—" : present ? "присутствовал" : "отсутствовал";
    return started ? (
      <select
        aria-label={`Посещение — ${person.full_name}`}
        aria-description={person.label}
        disabled={pending}
        value={present == null ? "" : String(present)}
        onChange={(event) => {
          const next = { ...marks };
          if (!event.target.value) delete next[person.key];
          else next[person.key] = event.target.value === "true";
          setDraft({ ...meeting, marks: next });
        }}
      >
        <option value="">—</option>
        <option value="true">присутствовал</option>
        <option value="false">отсутствовал</option>
      </select>
    ) : (
      <span>{label}</span>
    );
  }

  return (
    <>
      <AppSidebar />
      <AppTopbar />
      <main className={calendar.main}>
        <h1>{meeting.team}</h1>
      </main>
      <dialog
        ref={drawer}
        className={styles.drawer}
        aria-labelledby="meeting-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!pending && !editing) close();
        }}
        onClick={(event) => {
          if (!pending && !editing && event.currentTarget === event.target)
            close();
        }}
      >
        <div className={styles.content}>
          <div className={styles.actions}>
            {status === "scheduled" && (
              <>
                <button
                  type="button"
                  className={styles.primary}
                  disabled={pending}
                  onClick={() => save.mutate("inProgress")}
                >
                  Начать встречу
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setEditing(current)}
                >
                  Изменить
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => save.mutate("canceled")}
                >
                  Отменить
                </button>
              </>
            )}
            {status === "canceled" && (
              <button
                type="button"
                className={styles.primary}
                disabled={pending}
                onClick={() => save.mutate("scheduled")}
              >
                Восстановить
              </button>
            )}
            {started && (
              <>
                <button
                  type="button"
                  disabled={pending}
                  className={styles.primary}
                  onClick={() => save.mutate("completed")}
                >
                  Сохранить и закрыть
                </button>
                <button
                  type="button"
                  disabled={pending || !dirty}
                  onClick={() => save.mutate("inProgress")}
                >
                  Сохранить черновик
                </button>
              </>
            )}
            <button
              className={styles.close}
              disabled={pending}
              type="button"
              onClick={close}
            >
              Закрыть
            </button>
          </div>
          {save.error && <p role="alert">{save.error.message}</p>}
          {started && (
            <small role="status">
              {dirty
                ? "Есть несохранённые изменения."
                : "Протокол и отметки доступны всем сотрудникам. Сохраните черновик, чтобы продолжить позже."}
            </small>
          )}
          <div className={styles.titleRow}>
            <div>
              <h1 id="meeting-title">
                {meeting.title} · {meeting.team}
              </h1>
              <p>{meeting.project}</p>
            </div>
            <span className={`${calendar.status} ${calendar[status]}`}>
              {statusLabels[status]}
            </span>
          </div>
          <div className={styles.dateFields}>
            <label>
              Дата встречи
              <input type="date" value={meeting.date} readOnly />
            </label>
            <label>
              Время начала
              <input type="time" value={meeting.start} readOnly />
            </label>
            {meeting.endDate !== meeting.date && (
              <label>
                Дата окончания
                <input type="date" value={meeting.endDate} readOnly />
              </label>
            )}
            <label>
              Время окончания
              <input type="time" value={meeting.end} readOnly />
            </label>
          </div>
          <label>
            Описание
            {started ? (
              <input
                value={meeting.description}
                disabled={pending}
                maxLength={20000}
                onChange={(e) =>
                  setDraft({ ...meeting, description: e.target.value })
                }
              />
            ) : (
              <span>{meeting.description || "—"}</span>
            )}
          </label>
          <div className={styles.location}>
            {meeting.ktalk_url ? (
              <a href={meeting.ktalk_url} target="_blank" rel="noreferrer">
                Контур.Толк
              </a>
            ) : (
              <button disabled={pending || dirty} onClick={() => room.mutate()}>
                Создать комнату Контур.Толк
              </button>
            )}
            {room.error && <p role="alert">{room.error.message}</p>}
            {dirty && !meeting.ktalk_url && (
              <small>Для создания комнаты сохраните черновик.</small>
            )}
            <h2>Место проведения</h2>
            {started ? (
              <input
                aria-label="Место проведения"
                value={meeting.location}
                disabled={pending}
                maxLength={20000}
                onChange={(e) =>
                  setDraft({ ...meeting, location: e.target.value })
                }
              />
            ) : /^https?:\/\//i.test(meeting.location) ? (
              <a href={meeting.location} target="_blank" rel="noreferrer">
                {meeting.location}
              </a>
            ) : (
              meeting.location || "—"
            )}
          </div>
          <section className={styles.card}>
            <h2>
              Задачи с предыдущих встреч
              {started && (
                <small>Отметка о выполнении сохраняется сразу.</small>
              )}
            </h2>
            {toggle.error && <p role="alert">{toggle.error.message}</p>}
            <ul>
              {current.previous_tasks.map((task) => (
                <li key={task.id}>
                  {started && (
                    <input
                      type="checkbox"
                      checked={task.done}
                      aria-label={task.title}
                      disabled={pending}
                      onChange={() => toggle.mutate(task)}
                    />
                  )}
                  <TaskInfo task={task} />
                </li>
              ))}
              {!current.previous_tasks.length && (
                <li>Нет задач с прошлой встречи.</li>
              )}
            </ul>
          </section>
          {(started || status === "completed") && (
            <>
              <section className={styles.card}>
                <h2>Новые задачи</h2>
                <ul>
                  {tasks.map((task, index) => (
                    <li key={task.id ?? "new-" + index}>
                      <TaskInfo task={task} />
                      {started && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            setDraft({
                              ...meeting,
                              tasks: tasks.filter((t) => t !== task),
                            })
                          }
                        >
                          Удалить задачу
                        </button>
                      )}
                    </li>
                  ))}
                  {!tasks.length && <li>Нет новых задач.</li>}
                </ul>
              </section>
              {started && (
                <form className={styles.addTask} onSubmit={addTask}>
                  <input
                    aria-label="Новая задача"
                    name="title"
                    placeholder="Новая задача..."
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    required
                    pattern=".*\S.*"
                    maxLength={20000}
                    disabled={pending}
                  />
                  <select
                    aria-label="Исполнитель"
                    name="owner"
                    disabled={pending}
                    value={owner}
                    onChange={(event) => setOwner(event.target.value)}
                  >
                    <option value="">Без исполнителя</option>
                    {participants.map((person) => (
                      <option key={person.key} value={person.key}>
                        {person.label}
                      </option>
                    ))}
                  </select>
                  <button
                    className={styles.primary}
                    type="submit"
                    disabled={pending}
                  >
                    Добавить
                  </button>
                </form>
              )}
              <label className={styles.minutes}>
                Протокол
                <textarea
                  aria-label="Протокол"
                  value={meeting.minutes}
                  readOnly={!started || pending}
                  maxLength={20000}
                  onChange={(event) =>
                    setDraft({ ...meeting, minutes: event.target.value })
                  }
                />
              </label>
            </>
          )}
          <section className={styles.card}>
            <h2>Кураторы</h2>
            <ul>
              {meeting.curators.map((person) => (
                <li key={person.key}>
                  <div>
                    {person.full_name}
                    <small>Куратор №{person.account_id}</small>
                  </div>
                  {attendanceField(person)}
                </li>
              ))}
              {!meeting.curators.length && <li>Нет назначенных кураторов.</li>}
            </ul>
          </section>
          <section className={styles.card}>
            <h2>Студенты</h2>
            <ul>
              {meeting.students.map((person) => (
                <li key={person.key}>
                  <div>
                    {person.full_name}
                    <small>
                      {studentRole(person.role)} · {person.study_group} ·{" "}
                      {person.university_name} · №{person.student_id}
                    </small>
                  </div>
                  {attendanceField(person)}
                </li>
              ))}
              {!meeting.students.length && <li>Состав команды не указан.</li>}
            </ul>
          </section>
          {remove.error && <p role="alert">{remove.error.message}</p>}
          <div className={styles.actions}>
            <button
              disabled={pending}
              onClick={() => {
                if (
                  confirm(
                    "Удалить встречу с протоколом и задачами для всех участников?",
                  )
                )
                  remove.mutate();
              }}
            >
              Удалить встречу
            </button>
          </div>
        </div>
        {editing && (
          <MeetingDialog
            meeting={editing}
            onSave={(_, row) => {
              updateCache(row);
              setEditing(null);
            }}
            onClose={() => setEditing(null)}
          />
        )}
      </dialog>
    </>
  );
}

function TaskInfo({ task }: { task: MeetingTask }) {
  return (
    <div className={task.done ? styles.done : undefined}>
      {task.title}
      <small>
        {task.owner_name
          ? `${task.owner_name} · ${studentRole(task.role ?? "—")} №${task.student_id ?? task.account_id}`
          : "Без исполнителя"}
      </small>
    </div>
  );
}
