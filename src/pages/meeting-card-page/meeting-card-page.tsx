import { LoadingDialog } from "../../components/loading";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  createContext,
  useContext,
  type ReactNode,
  type ComponentProps,
} from "react";
import { useMatch, useNavigate } from "react-router-dom";
import { QueryBoundary } from "../../app/QueryBoundary";
import {
  useMeeting,
  useToggleTask,
  participantIds,
  participantKey,
  taskPayload,
  type MeetingRead,
  statusLabels,
  type Meeting,
  type MeetingTask,
  type MeetingStatus,
} from "../../data/meetings";
import { api, refreshAfterWrite, useSave } from "../../data/api";
import { studentRole } from "../../data/students";
import { useUnsavedChanges } from "../../hooks/use-unsaved-changes";
import { MeetingDialog } from "../meetings-page/meeting-dialog";
import calendar from "../meetings-page/meetings-page.module.css";
import styles from "./meeting-card-page.module.css";

const OpenMeeting = createContext<(id: number) => void>(() => {});

export function MeetingButton({
  id,
  ...props
}: Omit<ComponentProps<"button">, "id"> & { id: number }) {
  const open = useContext(OpenMeeting);
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      {...props}
      onClick={() => open(id)}
    />
  );
}

export function MeetingProvider({ children }: { children: ReactNode }) {
  const legacy = useMatch("/meetings/:meetingId");
  const navigate = useNavigate();
  const [selected, setSelected] = useState<number | null>(null);
  const id = selected ?? Number(legacy?.params.meetingId);
  function close() {
    setSelected(null);
    if (legacy) navigate("/meetings", { replace: true });
  }
  return (
    <OpenMeeting.Provider value={setSelected}>
      {children}
      {id > 0 && (
        <QueryBoundary fallback={<LoadingDialog drawer onClose={close} />}>
          <MeetingDrawer key={id} id={id} onClose={close} />
        </QueryBoundary>
      )}
    </OpenMeeting.Provider>
  );
}

type Draft = Omit<Meeting, "tasks"> & { tasks: MeetingTask[] };

function MeetingDrawer({ id, onClose }: { id: number; onClose: () => void }) {
  const current = useMeeting(id);
  const drawer = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editText, setEditText] = useState(false);
  const [editing, setEditing] = useState<Meeting | null>(null);
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState("");
  const [editingTask, setEditingTask] = useState<{
    index: number;
    source: Draft;
  } | null>(null);
  const taskInput = useRef<HTMLInputElement>(null);
  const meeting = draft ?? editingTask?.source ?? current;
  const { status, tasks, marks } = meeting;
  const participants = [...meeting.curators, ...meeting.students];
  const started = status === "inProgress";
  const path = "/meetings/" + meeting.id;
  const client = useQueryClient();
  const canEditTasks = status !== "canceled";
  const dirty = !!draft || !!title.trim() || editingTask !== null;
  const invalidTask = editingTask !== null && !title.trim();
  const allowClose = useUnsavedChanges(dirty);

  useEffect(() => {
    const modal = drawer.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  function close() {
    if (
      !dirty ||
      confirm("Есть несохранённые изменения. Закрыть без сохранения?")
    )
      onClose();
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
      onClose();
    },
  });
  const room = useSave(
    () => api<MeetingRead>(path + "/ktalk-room", "PUT"),
    updateCache,
  );
  const toggle = useToggleTask();

  function updatedTasks(): MeetingTask[] {
    if (!title.trim()) return tasks;
    const person = participants.find((p) => p.key === owner);
    const original =
      editingTask === null ? undefined : tasks[editingTask.index];
    const task = {
      id: original?.id,
      ...participantIds(person ?? {}),
      title: title.trim(),
      done: original?.done ?? false,
      owner_name: person?.full_name ?? null,
      role: person?.role ?? null,
      meeting_id: meeting.id,
    };
    return editingTask === null
      ? [...tasks, task]
      : tasks.map((t, i) => (i === editingTask.index ? task : t));
  }
  function clearTask() {
    setEditingTask(null);
    setTitle("");
    setOwner("");
  }
  function addTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    setDraft({ ...meeting, tasks: updatedTasks() });
    clearTask();
  }
  const save = useSave(
    (next: MeetingStatus) =>
      api<MeetingRead>(path, "PATCH", {
        version: meeting.version,
        ...(next !== status && { status: next }),
        ...((started || dirty) && { tasks: updatedTasks().map(taskPayload) }),
        ...(started && {
          minutes: meeting.minutes,
          description: meeting.description,
          location: meeting.location.trim(),
          attendance: participants.flatMap((p) =>
            marks[p.key] == null
              ? []
              : [{ ...participantIds(p), present: marks[p.key] }],
          ),
        }),
      }),
    (row) => {
      updateCache(row);
      clearTask();
      setDraft(null);
      if (started && row.status === "completed") {
        allowClose();
        onClose();
      }
    },
  );
  const pending =
    save.isPending || room.isPending || remove.isPending || toggle.isPending;

  function attendanceField(person: (typeof participants)[number]) {
    const present = marks[person.key];
    if (!started && (status !== "completed" || present == null))
      return <span>—</span>;
    return (
      <label className={styles.attendance}>
        <input
          type="checkbox"
          aria-label={`Посещение — ${person.full_name}`}
          aria-description={person.label}
          checked={present === true}
          disabled={!started || pending}
          ref={(el) => {
            if (el) el.indeterminate = present == null;
          }}
          onChange={() => {
            const next = { ...marks };
            if (present === false) delete next[person.key];
            else next[person.key] = !present;
            setDraft({ ...meeting, marks: next });
          }}
        />
        {present == null
          ? "без отметки"
          : present
            ? "присутствовал"
            : "отсутствовал"}
      </label>
    );
  }

  const deleteButton = (
    <button
      className={styles.delete}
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
  );
  return (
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
                disabled={pending || dirty}
                onClick={() => save.mutate("inProgress")}
              >
                Начать встречу
              </button>
              <ActionMenu label="Изменить" disabled={pending || dirty}>
                <button
                  type="button"
                  onClick={() => {
                    setEditText(false);
                    setEditing(current);
                  }}
                >
                  Изменить эту встречу
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditText(true);
                    setEditing(current);
                  }}
                >
                  Название и описание
                </button>
                {!meeting.ktalk_url && (
                  <button type="button" onClick={() => room.mutate()}>
                    Создать комнату Контур.Толк
                  </button>
                )}
              </ActionMenu>
              <ActionMenu label="Отменить" disabled={pending || dirty}>
                <button type="button" onClick={() => save.mutate("canceled")}>
                  Отменить эту встречу
                </button>
                {deleteButton}
              </ActionMenu>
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
                disabled={pending || invalidTask}
                className={styles.primary}
                onClick={() => save.mutate("completed")}
              >
                Сохранить и закрыть
              </button>
            </>
          )}
          {!started && (
            <button
              className={styles.close}
              disabled={pending}
              type="button"
              onClick={close}
            >
              Закрыть
            </button>
          )}
        </div>
        {room.error && <p role="alert">{room.error.message}</p>}
        {remove.error && <p role="alert">{remove.error.message}</p>}
        {save.error && <p role="alert">{save.error.message}</p>}
        <div className={styles.titleRow}>
          <div>
            <h1 title={meeting.title} id="meeting-title">
              {meeting.team}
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
        {(started || meeting.description) && (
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
        )}
        <div className={styles.location}>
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
            meeting.location || (!meeting.ktalk_url && "—")
          )}
          {meeting.ktalk_url && meeting.ktalk_url !== meeting.location && (
            <a
              className={styles.room}
              href={meeting.ktalk_url}
              target="_blank"
              rel="noreferrer"
            >
              {meeting.ktalk_url}
            </a>
          )}
        </div>
        <section className={styles.card}>
          <h2>
            Задачи с предыдущей встречи
            {started && (
              <small>
                Отметьте выполненные. Неотмеченные задачи автоматически перейдут
                на следующую встречу.
              </small>
            )}
          </h2>
          {toggle.error && <p role="alert">{toggle.error.message}</p>}
          <ul>
            {current.previous_tasks.map((task) => (
              <li key={task.id}>
                {canEditTasks && (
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
        <section className={styles.card}>
          <h2>Задачи на следующую встречу</h2>
          <ul>
            {tasks.map((task, index) => (
              <li key={task.id ?? "new-" + index}>
                {canEditTasks && (
                  <input
                    type="checkbox"
                    checked={task.done}
                    aria-label={task.title}
                    disabled={pending}
                    onChange={() =>
                      setDraft({
                        ...meeting,
                        tasks: tasks.map((t) =>
                          t === task ? { ...t, done: !t.done } : t,
                        ),
                      })
                    }
                  />
                )}
                <TaskInfo task={task} />
                {canEditTasks && (
                  <div className={styles.taskActions}>
                    <button
                      type="button"
                      disabled={
                        pending || editingTask !== null || !!title.trim()
                      }
                      onClick={() => {
                        setEditingTask({ index, source: meeting });
                        setTitle(task.title);
                        setOwner(participantKey(task));
                        taskInput.current?.focus();
                      }}
                    >
                      Изменить задачу
                    </button>
                    <button
                      type="button"
                      aria-label="Удалить задачу"
                      className={styles.trash}
                      disabled={pending || editingTask !== null}
                      onClick={() =>
                        setDraft({
                          ...meeting,
                          tasks: tasks.filter((t) => t !== task),
                        })
                      }
                    ></button>
                  </div>
                )}
              </li>
            ))}
            {!tasks.length && <li>Нет новых задач.</li>}
          </ul>
        </section>
        {canEditTasks && (
          <form className={styles.addTask} onSubmit={addTask}>
            <input
              ref={taskInput}
              aria-label={
                editingTask === null ? "Новая задача" : "Название задачи"
              }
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
                  {shortName(person.full_name)} · {person.role}
                </option>
              ))}
            </select>
            <button
              className={styles.primary}
              type="submit"
              disabled={pending || !title.trim()}
            >
              {editingTask === null ? "Добавить" : "Применить"}
            </button>
            {editingTask !== null && (
              <button type="button" disabled={pending} onClick={clearTask}>
                Отменить правку
              </button>
            )}
          </form>
        )}
        {canEditTasks && !started && dirty && (
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primary}
              disabled={pending || invalidTask}
              onClick={() => save.mutate(status)}
            >
              Сохранить задачи
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                clearTask();
                setDraft(null);
              }}
            >
              Сбросить изменения
            </button>
          </div>
        )}
        {status !== "scheduled" && (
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
        )}
        <section className={styles.card}>
          <h2>Кураторы</h2>
          <ul>
            {meeting.curators.map((person) => (
              <li key={person.key}>
                <div>{person.full_name}</div>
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
                    {studentRole(person.role)}
                    {meeting.students.some(
                      (s) =>
                        s.full_name === person.full_name &&
                        s.key !== person.key,
                    ) && ` · ${person.study_group} · №${person.student_id}`}
                  </small>
                </div>
                {attendanceField(person)}
              </li>
            ))}
            {!meeting.students.length && <li>Состав команды не указан.</li>}
          </ul>
        </section>
        {started && (
          <small role="status">
            {dirty
              ? "Есть несохранённые изменения."
              : "Протокол и отметки доступны всем сотрудникам. Сохраните черновик, чтобы продолжить позже."}
          </small>
        )}
        {status !== "scheduled" && (
          <div className={styles.actions}>
            {started && (
              <>
                {" "}
                <button
                  type="button"
                  disabled={pending || !dirty || invalidTask}
                  onClick={() => save.mutate("inProgress")}
                >
                  Сохранить черновик
                </button>
                <button type="button" disabled={pending} onClick={close}>
                  Закрыть
                </button>
              </>
            )}
            {started && !meeting.ktalk_url && (
              <button disabled={pending || dirty} onClick={() => room.mutate()}>
                Создать комнату Контур.Толк
              </button>
            )}
            {deleteButton}
          </div>
        )}
      </div>
      {editing && (
        <MeetingDialog
          meeting={editing}
          editText={editText}
          onSave={(_, row) => {
            updateCache(row);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </dialog>
  );
}

function TaskInfo({ task }: { task: MeetingTask }) {
  return (
    <div className={task.done ? styles.done : undefined}>
      {task.title}
      <small>
        {task.owner_name
          ? `${shortName(task.owner_name)} - ${studentRole(task.role ?? "—")}`
          : "Без исполнителя"}
      </small>
    </div>
  );
}

function shortName(name: string) {
  const [surname, ...rest] = name.trim().split(/\s+/);
  return [surname, ...rest.map((part) => part[0] + ".")].join(" ");
}

function ActionMenu({
  label,
  disabled,
  children,
}: {
  label: string;
  disabled: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <div
      className={styles.menu}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        disabled={disabled}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {label}
      </button>
      {open && <div onClick={() => setOpen(false)}>{children}</div>}
    </div>
  );
}
