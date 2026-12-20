import { useEffect, useRef, useState } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import {
  meetingsOn,
  readMeetings,
  saveMeeting,
  statusLabels,
  type Meeting,
  type MeetingTask,
} from "../../data/meetings";
import { readTeams } from "../../data/teams";
import { readProjects } from "../../data/projects";
import { useDocumentTitle } from "../../hooks/use-document-title";
import { TeamProject } from "../team-card-page/team-project";
import { MeetingDialog } from "../meetings-page/meeting-dialog";
import calendar from "../meetings-page/meetings-page.module.css";
import styles from "./meeting-card-page.module.css";

export function MeetingCardPage() {
  const { meetingId = "" } = useParams();
  const meetings = readMeetings();
  const [, occurrence] = meetingId.split("~");
  const meeting =
    meetings.find((item) => item.id === meetingId) ??
    (occurrence &&
      meetingsOn(meetings, occurrence).find((item) => item.id === meetingId));

  return meeting ? (
    <MeetingDrawer key={meeting.id} initial={meeting} />
  ) : (
    <Navigate to="/meetings" replace />
  );
}

function MeetingDrawer({ initial }: { initial: Meeting }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const drawer = useRef<HTMLDialogElement>(null);
  const [meeting, setMeeting] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [teams] = useState(readTeams);
  const [projects] = useState(readProjects);
  const team = teams.find((item) => item.slug === meeting.teamSlug);
  const project = projects.find((item) => item.slug === meeting.projectSlug);
  const { status, previousTasks, tasks = [], attendance = {} } = meeting;
  const started = status === "inProgress";
  const recorded = started || status === "completed";

  useDocumentTitle(`Встреча · ${meeting.team}`);
  useEffect(() => {
    drawer.current?.showModal();
  }, []);

  function close() {
    navigate("/meetings", { state: { mode: state?.mode, date: meeting.date } });
  }

  function save(next: Meeting) {
    saveMeeting(next);
    setMeeting(next);
    setEditing(false);
  }

  function addTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title")).trim();
    if (!title) return;
    setMeeting({
      ...meeting,
      tasks: [...tasks, { title, owner: String(data.get("owner")) }],
    });
    event.currentTarget.reset();
  }

  function attendanceField(name: string) {
    const present = attendance[name];
    const label =
      present == null ? "—" : present ? "присутствовал" : "отсутствовал";
    return started ? (
      <select
        aria-label={`Посещение — ${name}`}
        value={present == null ? "" : String(present)}
        onChange={(event) =>
          setMeeting({
            ...meeting,
            attendance: {
              ...attendance,
              [name]: event.target.value === "true",
            },
          })
        }
      >
        <option value="" disabled>
          —
        </option>
        <option value="true">присутствовал</option>
        <option value="false">отсутствовал</option>
      </select>
    ) : (
      <span>{recorded ? label : "—"}</span>
    );
  }

  return (
    <>
      <AppSidebar />
      <AppTopbar />
      {team && project ? (
        <TeamProject
          team={team}
          project={project}
          period={project.teamsByPeriod[0]?.period ?? "Осень 2026"}
        />
      ) : (
        <main className={calendar.main}>
          <h1>{meeting.team}</h1>
        </main>
      )}
      <dialog
        ref={drawer}
        className={styles.drawer}
        aria-labelledby="meeting-title"
        onCancel={close}
        onClick={(event) => {
          if (event.currentTarget === event.target) close();
        }}
      >
        <div className={styles.content}>
          <div className={styles.actions}>
            {status === "scheduled" && (
              <>
                <button
                  type="button"
                  className={styles.primary}
                  onClick={() => save({ ...meeting, status: "inProgress" })}
                >
                  Начать встречу
                </button>
                <button type="button" onClick={() => setEditing(true)}>
                  Изменить
                </button>
                <button
                  type="button"
                  onClick={() => save({ ...meeting, status: "canceled" })}
                >
                  Отменить
                </button>
              </>
            )}
            {status === "canceled" && (
              <button
                type="button"
                className={styles.primary}
                onClick={() => save({ ...meeting, status: "scheduled" })}
              >
                Восстановить
              </button>
            )}
            {started && (
              <button
                type="button"
                className={styles.primary}
                onClick={() => {
                  save({ ...meeting, status: "completed" });
                  close();
                }}
              >
                Сохранить и закрыть
              </button>
            )}
            <button className={styles.close} type="button" onClick={close}>
              Закрыть
            </button>
          </div>
          <div className={styles.titleRow}>
            <div>
              <h1 id="meeting-title">{meeting.team}</h1>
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
            <label>
              Время окончания
              <input type="time" value={meeting.end} readOnly />
            </label>
          </div>
          {recorded && (
            <label>
              Описание
              {started ? (
                <input
                  value={meeting.description ?? ""}
                  onChange={(event) =>
                    setMeeting({ ...meeting, description: event.target.value })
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
                onChange={(event) =>
                  setMeeting({ ...meeting, location: event.target.value })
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
              Задачи с предыдущей встречи
              {started && <small>Отметьте выполненные задачи.</small>}
            </h2>
            <ul>
              {previousTasks.map((task, index) => (
                <li key={index}>
                  {started && (
                    <input
                      type="checkbox"
                      checked={!!task.done}
                      aria-label={task.title}
                      onChange={(event) =>
                        setMeeting({
                          ...meeting,
                          previousTasks: previousTasks.map((item, i) =>
                            i === index
                              ? { ...item, done: event.target.checked }
                              : item,
                          ),
                        })
                      }
                    />
                  )}
                  <TaskInfo task={task} />
                </li>
              ))}
              {!previousTasks.length && <li>Нет задач с прошлой встречи.</li>}
            </ul>
          </section>
          {status !== "scheduled" && (
            <>
              <section className={styles.card}>
                <h2>Новые задачи</h2>
                <ul>
                  {tasks.map((task, index) => (
                    <li key={index}>
                      <TaskInfo task={task} />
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
                    required
                  />
                  <select aria-label="Исполнитель" name="owner">
                    <option>Без исполнителя</option>
                    {meeting.curators.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                    {meeting.students.map(({ name }) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                  <button className={styles.primary} type="submit">
                    Добавить
                  </button>
                </form>
              )}
              <label className={styles.minutes}>
                Протокол
                <textarea
                  value={meeting.minutes ?? ""}
                  readOnly={!started}
                  onChange={(event) =>
                    setMeeting({ ...meeting, minutes: event.target.value })
                  }
                />
              </label>
            </>
          )}
          <section className={styles.card}>
            <h2>Кураторы</h2>
            <ul>
              {meeting.curators.map((name) => (
                <li key={name}>
                  {name}
                  {attendanceField(name)}
                </li>
              ))}
              {!meeting.curators.length && <li>Нет назначенных кураторов.</li>}
            </ul>
          </section>
          <section className={styles.card}>
            <h2>Студенты</h2>
            <ul>
              {meeting.students.map(({ name, role }) => (
                <li key={name}>
                  <div>
                    {name}
                    <small>{role}</small>
                  </div>
                  {attendanceField(name)}
                </li>
              ))}
              {!meeting.students.length && <li>Состав команды не указан.</li>}
            </ul>
          </section>
        </div>
        {editing && (
          <MeetingDialog
            meeting={meeting}
            onSave={save}
            onClose={() => setEditing(false)}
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
      <small>{task.owner}</small>
    </div>
  );
}
