import { LoadingDialog, Spinner } from "../../components/loading";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Suspense,
  useEffect,
  useRef,
  useState,
  createContext,
  useContext,
  type ReactNode,
  type ComponentProps,
} from "react";
import { useMatch, useNavigate } from "react-router-dom";
import { QueryBoundary } from "../../app/QueryBoundary";
import {
  useMeeting,
  useMeetingPreview,
  participantIds,
  participantKey,
  taskPayload,
  type MeetingRead,
  statusLabels,
  type Meeting,
  type MeetingTask,
  type MeetingStatus,
} from "../../data/meetings";
import { api, refreshAfterWrite, useRows, useSave } from "../../data/api";
import { studentRole } from "../../data/students";
import { useUnsavedChanges } from "../../hooks/use-unsaved-changes";
import type { Assignment } from "../../data/projects";
import {
  ScheduleFields,
  resolveSchedule,
} from "../meetings-page/schedule-fields";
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
  const content = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<Meeting | null>(null);
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState("");
  const [editingTask, setEditingTask] = useState<number | null>(null);
  const [completed, setCompleted] = useState<number[]>([]);
  const taskInput = useRef<HTMLInputElement>(null);
  // Keep the version seen when editing began, even if a background refetch completes.
  const meeting = draft ?? editing ?? current;
  const { status, tasks, marks } = meeting;
  const started = status === "inProgress";
  const live = started && !editing;
  const path = "/meetings/" + meeting.id;
  const client = useQueryClient();
  const dirty =
    !!draft || !!title.trim() || editingTask !== null || completed.length > 0;
  const allowClose = useUnsavedChanges(dirty);

  const assignments = useRows<Assignment>("/project-teams", !!editing);
  const options = resolveSchedule(meeting, assignments ?? []);
  const schedule = editing && assignments ? options.payload : null;
  const moved =
    schedule &&
    (meeting.teamSlug !== editing?.teamSlug ||
      meeting.date !== editing?.date ||
      meeting.start !== editing?.start ||
      schedule.project_team_id !== editing?.project_team_id);
  const roster = useMeetingPreview(
    id,
    meeting.teamSlug,
    moved ? schedule : null,
  );
  const { curators, students, previous_tasks } =
    moved && roster.data ? roster.data : meeting;
  const previous = previous_tasks.map((task) =>
    completed.includes(task.id) ? { ...task, done: true } : task,
  );
  const completedIds = previous
    .filter((task) => task.done)
    .map((task) => task.id);
  const participants = [...curators, ...students];
  const hasParticipant = (key: string) =>
    !key || participants.some((p) => p.key === key);
  const invalidMarks = Object.keys(marks).some((key) => !hasParticipant(key));
  const invalidOwner =
    !hasParticipant(owner) ||
    tasks.some(
      (task, index) =>
        index !== editingTask && !hasParticipant(participantKey(task)),
    );
  const invalidTask = editingTask !== null && !title.trim();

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

  function cancelEdit() {
    clearTask();
    setCompleted([]);
    setDraft(null);
    setEditing(null);
    save.reset();
  }

  function updatedTasks(): MeetingTask[] {
    if (!title.trim()) return tasks;
    const person = participants.find((p) => p.key === owner);
    const original = editingTask === null ? undefined : tasks[editingTask];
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
      : tasks.map((t, i) => (i === editingTask ? task : t));
  }
  function clearTask() {
    setEditingTask(null);
    setTitle("");
    setOwner("");
  }
  function addTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !hasParticipant(owner)) return;
    setDraft({ ...meeting, tasks: updatedTasks() });
    clearTask();
  }
  const save = useSave(
    (next: MeetingStatus) =>
      api<MeetingRead>(path, "PATCH", {
        version: meeting.version,
        ...(next !== status && { status: next }),
        ...(editing &&
          schedule && {
            ...(moved && {
              starts_at: schedule.starts_at,
              project_team_id: schedule.project_team_id,
            }),
            ...((meeting.end !== editing.end ||
              meeting.endDate !== editing.endDate) && {
              ends_at: schedule.ends_at,
            }),
            ...(meeting.teamSlug !== editing.teamSlug && {
              team_id: Number(meeting.teamSlug),
            }),
            title: meeting.title.trim(),
            description: meeting.description,
            location: meeting.location.trim(),
            minutes: meeting.minutes,
            tasks: updatedTasks().map(taskPayload),
            ...(completedIds.length && {
              completed_previous_task_ids: completedIds,
            }),
          }),
        ...(live && {
          minutes: meeting.minutes,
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
      setCompleted([]);
      setDraft(null);
      setEditing(null);
      if (live && row.status === "completed") {
        allowClose();
        onClose();
      }
    },
  );
  const pending = save.isPending || room.isPending || remove.isPending;
  const canSave =
    !pending &&
    !!schedule &&
    !!meeting.title.trim() &&
    !invalidTask &&
    !invalidOwner &&
    !invalidMarks &&
    (!moved || !!roster.data);

  useEffect(() => {
    content.current?.scrollTo(0, 0);
  }, [editing, save.error]);

  function attendanceField(person: (typeof participants)[number]) {
    const present = marks[person.key];
    if (!started && present == null) return <span>—</span>;
    return (
      <label className={styles.attendance}>
        <input
          type="checkbox"
          aria-label={`Посещение — ${person.full_name}`}
          aria-description={person.label}
          checked={present === true}
          disabled={!live || pending}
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
        if (!pending) close();
      }}
      onClick={(event) => {
        if (!pending && event.currentTarget === event.target) close();
      }}
    >
      <div className={styles.content} ref={content}>
        <div className={`${styles.actions} ${styles.toolbar}`}>
          {editing ? (
            <>
              <button
                type="submit"
                form="meeting-details"
                className={styles.primary}
                disabled={!canSave}
              >
                Сохранить
              </button>
              <button type="button" disabled={pending} onClick={cancelEdit}>
                Отмена
              </button>
            </>
          ) : (
            <>
              {status === "scheduled" && (
                <button
                  type="button"
                  className={styles.primary}
                  disabled={pending}
                  onClick={() => save.mutate("inProgress")}
                >
                  Начать встречу
                </button>
              )}
              {started && (
                <>
                  <button
                    type="button"
                    className={styles.primary}
                    disabled={pending}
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
              {status === "canceled" ? (
                <button
                  type="button"
                  className={styles.primary}
                  disabled={pending}
                  onClick={() => save.mutate("scheduled")}
                >
                  Восстановить
                </button>
              ) : (
                <button
                  type="button"
                  disabled={pending || dirty}
                  onClick={() => {
                    save.reset();
                    setEditing(current);
                  }}
                >
                  Изменить
                </button>
              )}
              {status === "scheduled" && (
                <ActionMenu label="Отменить" disabled={pending}>
                  <button type="button" onClick={() => save.mutate("canceled")}>
                    Отменить эту встречу
                  </button>
                  {deleteButton}
                </ActionMenu>
              )}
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
        {room.error && <p role="alert">{room.error.message}</p>}
        {remove.error && <p role="alert">{remove.error.message}</p>}
        {save.error && <p role="alert">{save.error.message}</p>}
        {live && dirty && (
          <small role="status">
            Есть несохранённые изменения. Чтобы изменить данные встречи и
            задачи, сохраните черновик.
          </small>
        )}
        <div className={styles.titleRow}>
          <div>
            <h1 id="meeting-title">
              {editing ? "Изменить встречу" : meeting.title}
            </h1>
            {!editing && (
              <p>
                {meeting.team} · {meeting.project}
              </p>
            )}
          </div>
          <span className={`${calendar.status} ${calendar[status]}`}>
            {statusLabels[status]}
          </span>
        </div>
        {editing ? (
          <form
            id="meeting-details"
            onSubmit={(event) => {
              event.preventDefault();
              if (canSave) save.mutate(status);
            }}
          >
            <fieldset disabled={pending} className={styles.details}>
              <label>
                Название
                <input
                  required
                  name="title"
                  maxLength={200}
                  value={meeting.title}
                  onChange={(e) =>
                    setDraft({ ...meeting, title: e.target.value })
                  }
                />
              </label>
              <Suspense fallback={<Spinner />}>
                {assignments ? (
                  <ScheduleFields
                    value={meeting}
                    options={options}
                    onChange={(patch) => setDraft({ ...meeting, ...patch })}
                  />
                ) : (
                  <Spinner />
                )}
              </Suspense>
              {moved && roster.isLoading && <Spinner compact />}
              {moved && roster.error && (
                <p role="alert">{roster.error.message}</p>
              )}
              {invalidMarks && (
                <p role="alert">
                  У некоторых участников уже есть отметки посещаемости.
                  Проверьте дату, команду и проект. Все отмеченные участники
                  должны входить в новый состав.
                </p>
              )}
              {invalidOwner && (
                <p role="alert">
                  Исполнитель задачи не входит в новый состав. Измените
                  исполнителя или выберите «Без исполнителя».
                </p>
              )}
              <label>
                Описание
                <textarea
                  name="description"
                  aria-label="Описание"
                  value={meeting.description}
                  maxLength={20000}
                  onChange={(e) =>
                    setDraft({ ...meeting, description: e.target.value })
                  }
                />
              </label>
              <label>
                Место проведения
                <input
                  name="location"
                  value={meeting.location}
                  maxLength={20000}
                  placeholder="Ссылка или адрес встречи"
                  onChange={(e) =>
                    setDraft({ ...meeting, location: e.target.value })
                  }
                />
              </label>
            </fieldset>
          </form>
        ) : (
          <>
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

            {meeting.description && (
              <div className={styles.description}>
                <h2>Описание</h2>
                {meeting.description}
              </div>
            )}
            <div className={styles.location}>
              <h2>Место проведения</h2>
              {/^https?:\/\//i.test(meeting.location) ? (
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
              {!meeting.ktalk_url && started && (
                <button
                  type="button"
                  disabled={pending || dirty}
                  onClick={() => room.mutate()}
                >
                  Создать комнату Контур.Толк
                </button>
              )}
            </div>
          </>
        )}
        <section className={styles.card}>
          <h2>
            Задачи с предыдущей встречи
            {editing && (
              <small>Невыполненные задачи перейдут на следующую встречу.</small>
            )}
          </h2>
          <ul>
            {previous.map((task) => (
              <li key={task.id}>
                {editing && (
                  <input
                    type="checkbox"
                    checked={task.done}
                    aria-label={task.title}
                    disabled={pending}
                    onChange={() =>
                      setCompleted(
                        task.done
                          ? completed.filter((id) => id !== task.id)
                          : [...completed, task.id],
                      )
                    }
                  />
                )}
                <TaskInfo task={task} />
              </li>
            ))}
            {!previous.length && <li>Нет задач с прошлой встречи.</li>}
          </ul>
        </section>
        <section className={styles.card}>
          <h2>Задачи на следующую встречу</h2>
          <ul>
            {tasks.map((task, index) => (
              <li key={task.id ?? "new-" + index}>
                {editing && (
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
                {editing && (
                  <div className={styles.taskActions}>
                    <button
                      type="button"
                      disabled={
                        pending || editingTask !== null || !!title.trim()
                      }
                      onClick={() => {
                        setEditingTask(index);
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
        {editing && (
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
              {!hasParticipant(owner) && (
                <option value={owner} disabled>
                  Вне состава
                </option>
              )}
              {participants.map((person) => (
                <option key={person.key} value={person.key}>
                  {person.label}
                  {person.role !== "Куратор" &&
                    ` · ${studentRole(person.role)}`}
                </option>
              ))}
            </select>
            <button
              className={styles.primary}
              type="submit"
              disabled={pending || !title.trim() || !hasParticipant(owner)}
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
        {(editing || status !== "scheduled" || meeting.minutes) && (
          <label className={styles.minutes}>
            Протокол
            <textarea
              aria-label="Протокол"
              value={meeting.minutes}
              readOnly={(!editing && !live) || pending}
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
            {curators.map((person) => (
              <li key={person.key}>
                <div>{person.full_name}</div>
                {attendanceField(person)}
              </li>
            ))}
            {!curators.length && <li>Нет назначенных кураторов.</li>}
          </ul>
        </section>
        <section className={styles.card}>
          <h2>Студенты</h2>
          <ul>
            {students.map((person) => (
              <li key={person.key}>
                <div>
                  {person.full_name}
                  <small>
                    {studentRole(person.role)}
                    {students.some(
                      (s) =>
                        s.full_name === person.full_name &&
                        s.key !== person.key,
                    ) && ` · ${person.study_group} · №${person.student_id}`}
                  </small>
                </div>
                {attendanceField(person)}
              </li>
            ))}
            {!students.length && <li>Состав команды не указан.</li>}
          </ul>
        </section>
        {live && !dirty && (
          <small role="status">
            Протокол и отметки доступны всем сотрудникам. Сохраните черновик,
            чтобы продолжить позже.
          </small>
        )}
        {!editing && status !== "scheduled" && (
          <div className={styles.actions}>{deleteButton}</div>
        )}
      </div>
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
