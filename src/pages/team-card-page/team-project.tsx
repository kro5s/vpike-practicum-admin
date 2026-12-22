import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  useMeetings,
  useToggleTask,
  statusLabels,
  type Meeting,
} from "../../data/meetings";
import { useWork } from "../../data/work";
import { studentRole } from "../../data/students";
import { Checkpoints } from "./checkpoints";
import { type Assignment, type Project } from "../../data/projects";
import { type TeamDetail as Team } from "../../data/teams";
import {
  TeamHeading,
  TeamRoster,
  UpcomingMeeting,
  ProjectHistory,
} from "./team-details";
import styles from "./team-card-page.module.css";
import shared from "../projects-page/projects-page.module.css";
import card from "../project-card-page/project-card-page.module.css";

type Props = {
  team: Team;
  project: Project;
  period: string;
  tab?: string;
  assignment: Assignment;
};
const tabs = {
  overview: "Обзор",
  roster: "Состав",
  meetings: "Встречи и протоколы",
  tasks: "Задачи",
  checkpoints: "Контрольные точки",
};

export function TeamProject({ team, project, period, tab, assignment }: Props) {
  const [params] = useSearchParams();
  const requested = tab ?? params.get("tab") ?? "overview";
  const active = Object.hasOwn(tabs, requested) ? requested : "overview";
  const meetings = useMeetings({
    team_id: team.slug,
    project_team_id: String(assignment.id),
  });
  const upcoming = meetings.find(
    (m) =>
      (m.status === "scheduled" || m.status === "inProgress") &&
      Date.parse(m.starts_at) >= Date.now(),
  );
  const info = { team, project, period, assignment };
  const work = useWork(assignment.id);
  const { artifacts } = work;
  return (
    <main className={shared.main}>
      <TeamHeading {...info} editable={active === "overview"} />
      <nav aria-label="Разделы проекта" className={styles.tabs}>
        {Object.entries(tabs).map(([key, label]) => (
          <Link
            key={key}
            aria-current={active === key ? "page" : undefined}
            to={`/teams/${team.slug}?${new URLSearchParams({ project: project.slug, period, assignment: String(assignment.id), tab: key })}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {active === "overview" && (
        <div className={styles.overview}>
          <div className={styles.column}>
            <section className={card.panel}>
              <h2>Сведения</h2>
              <dl>
                <div>
                  <dt>Проект</dt>
                  <dd>
                    <Link
                      className={styles.projectLink}
                      to={`/projects/${project.slug}`}
                    >
                      {project.name}
                    </Link>
                    {project.status === "continuing" && (
                      <span className={styles.continuing}>Продолжающийся</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Ожидаемый результат</dt>
                  <dd>{project.expectedResult}</dd>
                </div>
                <div>
                  <dt>Период</dt>
                  <dd>{period}</dd>
                </div>
                <div>
                  <dt>ВУЗ</dt>
                  <dd>{team.university}</dd>
                </div>
                <div>
                  <dt>Расписание</dt>
                  <dd>
                    {upcoming
                      ? [
                          new Date(upcoming.date + "T12:00").toLocaleDateString(
                            "ru",
                          ),
                          [upcoming.start, upcoming.end]
                            .filter(Boolean)
                            .join("–"),
                        ].join(" ")
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>Кураторы проекта</dt>
                  <dd>
                    <ol>
                      {project.curatorAccounts.map((c) => (
                        <li key={c.id}>{c.full_name}</li>
                      ))}
                    </ol>
                  </dd>
                </div>
              </dl>
            </section>
            <section className={card.panel}>
              <h2>Артефакты</h2>
              <dl>
                {[
                  ...new Set([
                    "Figma",
                    "Доска команды",
                    "Документация",
                    "Репозиторий Frontend",
                    "Репозиторий Backend",
                    ...artifacts.map((a) => a.name),
                  ]),
                ].map((name) => {
                  const matches = artifacts.filter((a) => a.name === name);
                  return (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>
                        {matches.length
                          ? matches.map(({ url }, i) => (
                              <a
                                key={i}
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {url}
                              </a>
                            ))
                          : "—"}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          </div>
          <div className={styles.column}>
            <UpcomingMeeting
              {...info}
              team={{ ...team, next: upcoming ?? null }}
            />
            <ProjectHistory {...info} />
          </div>
        </div>
      )}
      {active === "roster" && <TeamRoster {...info} />}
      {active === "meetings" && <MeetingList meetings={meetings} />}
      {active === "tasks" && <Tasks meetings={meetings} />}
      {active === "checkpoints" && (
        <Checkpoints team={team} assignmentId={assignment.id} work={work} />
      )}
    </main>
  );
}

function Filters({
  items,
  selected,
  onChange,
}: {
  items: Record<string, string>;
  selected: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className={styles.filters}>
      {Object.entries(items).map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={selected === value}
          onClick={() => onChange(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function MeetingList({ meetings }: { meetings: Meeting[] }) {
  const [filter, setFilter] = useState("all");
  const filtered = meetings.filter(
    (m) => filter === "all" || m.status === filter,
  );
  return (
    <section className={`${card.panel} ${styles.meetings}`}>
      <div className={card.header}>
        <Filters
          items={{
            all: "Все",
            completed: "Проведённые",
            scheduled: "Запланированные",
            inProgress: "Начатые",
            canceled: "Отменённые",
          }}
          selected={filter}
          onChange={setFilter}
        />
      </div>
      <div
        className={`${styles.scroll} ${shared.stacked}`}
        role="region"
        aria-label="Встречи и протоколы"
        tabIndex={0}
      >
        <table className={styles.table}>
          <thead>
            <tr>
              <th>№</th>
              <th>Дата</th>
              <th>Время</th>
              <th>Присутствовавшие кураторы</th>
              <th>Без отметки</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((meeting, i) => (
              <tr key={meeting.id}>
                <td>{i + 1}</td>
                <td data-label="Дата">
                  <Link
                    className={styles.projectLink}
                    to={`/meetings/${meeting.id}`}
                  >
                    {new Date(meeting.date + "T12:00").toLocaleDateString(
                      "ru",
                      {
                        weekday: "short",
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      },
                    )}
                  </Link>
                </td>
                <td data-label="Время">{meeting.start}</td>
                <td data-label="Присутствовавшие кураторы">
                  <Curators meeting={meeting} present={true} />
                </td>
                <td data-label="Без отметки">
                  <Curators meeting={meeting} present={undefined} />
                </td>
                <td data-label="Статус">
                  <span
                    className={`${shared.status} ${styles[meeting.status]}`}
                  >
                    {statusLabels[meeting.status]}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && <p className={card.emptyTeams}>Встреч нет</p>}
    </section>
  );
}

function Curators({
  meeting,
  present,
}: {
  meeting: Meeting;
  present: true | undefined;
}) {
  if (meeting.status !== "completed") return <>—</>;
  const people = meeting.curators.filter(
    (c) => meeting.marks[c.key] === present,
  );
  return people.length ? (
    people.map((c) => (
      <div key={c.key}>
        {c.full_name} · №{c.account_id}
      </div>
    ))
  ) : (
    <>—</>
  );
}

function Tasks({ meetings }: { meetings: Meeting[] }) {
  const toggle = useToggleTask();
  const [filter, setFilter] = useState("all");
  const tasks = meetings
    .flatMap((meeting) => meeting.tasks)
    .filter((task) => filter === "all" || task.done === (filter === "done"));
  return (
    <section className={`${card.panel} ${styles.tasks}`}>
      <div className={card.header}>
        <Filters
          items={{ open: "Открытые", done: "Выполненные", all: "Все" }}
          selected={filter}
          onChange={setFilter}
        />
      </div>
      {toggle.error && <p role="alert">{toggle.error.message}</p>}
      <div
        className={`${styles.scroll} ${shared.stacked}`}
        role="region"
        aria-label="Задачи"
        tabIndex={0}
      >
        <table className={styles.table}>
          <thead>
            <tr>
              <th aria-label="Отметка"></th>
              <th>Задачи</th>
              <th>Исполнитель</th>
              <th>Роль</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <tr key={task.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={task.title}
                    checked={task.done}
                    disabled={toggle.isPending}
                    onChange={() => toggle.mutate(task)}
                  />
                </td>
                <td data-label="Задача">
                  <Link
                    className={styles.projectLink}
                    to={"/meetings/" + task.meeting_id}
                  >
                    {task.title}
                  </Link>
                </td>
                <td data-label="Исполнитель">
                  {task.owner_name ?? "Без исполнителя"}
                  {task.student_id && (
                    <small className={styles.detail}>
                      Студент №{task.student_id}
                    </small>
                  )}
                  {task.account_id && (
                    <small className={styles.detail}>
                      Куратор №{task.account_id}
                    </small>
                  )}
                </td>
                <td data-label="Роль">{studentRole(task.role ?? "—")}</td>
                <td data-label="Статус">
                  {task.done ? "Выполнена" : "Открыта"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!tasks.length && <p className={card.emptyTeams}>Задач нет</p>}
    </section>
  );
}
