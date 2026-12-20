import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  readMeetings,
  saveMeeting,
  statusLabels,
  type Meeting,
} from "../../data/meetings";
import { readProjects, writeProjects, type Project } from "../../data/projects";
import { getRoster, type Team } from "../../data/teams";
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
  onEdit?: (teams: Team[]) => void;
};
const tabs = {
  overview: "Обзор",
  roster: "Состав",
  meetings: "Встречи и протоколы",
  tasks: "Задачи",
  checkpoints: "Контрольные точки",
};

export function TeamProject({ team, project, period, tab, onEdit }: Props) {
  const [params] = useSearchParams();
  const requested = tab ?? params.get("tab") ?? "overview";
  const active = Object.hasOwn(tabs, requested) ? requested : "overview";
  const isCurrent = project.teamsByPeriod.some(
    (t) => t.period === period && t.active,
  );
  const meetings = readMeetings().filter(
    (item) => item.teamSlug === team.slug && item.projectSlug === project.slug,
  );
  const latest = meetings.at(-1);
  const info = { team, project, period };
  const artifacts = project.artifactsByTeam?.[team.slug] ?? [];
  return (
    <main className={shared.main}>
      <TeamHeading
        {...info}
        onEdit={active === "overview" ? onEdit : undefined}
      />
      <nav aria-label="Разделы проекта" className={styles.tabs}>
        {Object.entries(tabs).map(([key, label]) => (
          <Link
            key={key}
            aria-current={active === key ? "page" : undefined}
            to={`/teams/${team.slug}?${new URLSearchParams({ project: project.slug, period, tab: key })}`}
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
                    {isCurrent &&
                      project.teamsByPeriod.some(
                        (t) => !t.active && t.teams.includes(team.name),
                      ) && (
                        <span className={styles.continuing}>
                          Продолжающийся
                        </span>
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
                    {latest
                      ? `${new Date(latest.date + "T12:00").toLocaleDateString("ru", { weekday: "short" })}, ${latest.start}–${latest.end}`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>Кураторы</dt>
                  <dd>
                    <ol>
                      {project.curators.map((name) => (
                        <li key={name}>{name}</li>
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
            <UpcomingMeeting {...info} />
            <ProjectHistory {...info} />
          </div>
        </div>
      )}
      {active === "roster" && <TeamRoster {...info} />}
      {active === "meetings" && <MeetingList meetings={meetings} />}
      {active === "tasks" && <Tasks meetings={meetings} />}
      {active === "checkpoints" && <Checkpoints {...info} />}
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
            canceled: "Отменённые",
          }}
          selected={filter}
          onChange={setFilter}
        />
      </div>
      <div
        className={styles.scroll}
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
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((meeting, i) => (
              <tr key={meeting.id}>
                <td>{i + 1}</td>
                <td>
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
                <td>{meeting.start}</td>
                <td>
                  {meeting.status === "completed"
                    ? meeting.curators
                        .filter((name) => meeting.attendance?.[name] !== false)
                        .map((name) => (
                          <div key={name}>
                            {name.split(" ").slice(0, 2).join(" ")}
                          </div>
                        ))
                    : "—"}
                </td>
                <td>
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

function Tasks({ meetings }: { meetings: Meeting[] }) {
  const [list, setList] = useState(meetings);
  const [filter, setFilter] = useState("all");
  const tasks = list
    .flatMap((meeting) =>
      (["previousTasks", "tasks"] as const).flatMap((source) =>
        (meeting[source] ?? []).map((task, index) => ({
          task,
          meeting,
          index,
          source,
        })),
      ),
    )
    .filter(
      (row, i, all) =>
        i ===
        all.findIndex(
          ({ task }) =>
            task.title === row.task.title && task.owner === row.task.owner,
        ),
    )
    .filter(
      ({ task }) => filter === "all" || !!task.done === (filter === "done"),
    );
  return (
    <section className={`${card.panel} ${styles.tasks}`}>
      <div className={card.header}>
        <Filters
          items={{ open: "Открытые", done: "Выполненные", all: "Все" }}
          selected={filter}
          onChange={setFilter}
        />
      </div>
      <div
        className={styles.scroll}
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
            {tasks.map(({ task, meeting, index, source }) => {
              const [name, role] = task.owner.split(" — ");
              return (
                <tr key={meeting.id + source + index}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={task.title}
                      checked={!!task.done}
                      onChange={() => {
                        const updated = {
                          ...meeting,
                          [source]: meeting[source]?.map((t) =>
                            t === task ? { ...task, done: !task.done } : t,
                          ),
                        };
                        saveMeeting(updated);
                        setList(list.map((m) => (m === meeting ? updated : m)));
                      }}
                    />
                  </td>
                  <td>{task.title}</td>
                  <td>{name || "—"}</td>
                  <td>{role ?? "—"}</td>
                  <td>{task.done ? "Выполнена" : "Открыта"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!tasks.length && <p className={card.emptyTeams}>Задач нет</p>}
    </section>
  );
}

type Grades = Record<string, { score: string; comment: string }>;
const points = ["КТ-1", "КТ-2", "КТ-3"];

function Checkpoints({ team, project, period }: Props) {
  const [point, setPoint] = useState("КТ-3");
  const key = `vpike_grades_${team.slug}_${project.slug}_${period}`;
  const [grades, setGrades] = useState<Grades>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "{}") ?? {};
    } catch {
      return {};
    }
  });
  const [artifacts, setArtifacts] = useState(
    project.artifactsByTeam?.[team.slug] ?? [],
  );
  const roster = getRoster(team);
  return (
    <div className={styles.column}>
      <section className={`${card.panel} ${styles.grades}`}>
        <div className={card.header}>
          <h2>Оценка участников команды</h2>
          <select
            className={shared.period}
            aria-label="Контрольная точка"
            value={point}
            onChange={(e) => setPoint(e.target.value)}
          >
            {points.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
        <div
          className={styles.scroll}
          role="region"
          aria-label="Оценка участников"
          tabIndex={0}
        >
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Студент</th>
                <th>Роль в команде</th>
                <th>Ваша оценка</th>
                <th>Комментарий</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((member) => {
                const id = point + member.name;
                const entry = grades[id] ?? { score: "", comment: "" };
                function update(field: "score" | "comment", value: string) {
                  const updated = {
                    ...grades,
                    [id]: { ...entry, [field]: value },
                  };
                  setGrades(updated);
                  localStorage.setItem(key, JSON.stringify(updated));
                }
                return (
                  <tr key={id}>
                    <td>{member.name}</td>
                    <td>{member.role}</td>
                    <td>
                      <input
                        aria-label={`Оценка, ${member.name}`}
                        type="number"
                        min="0"
                        max="100"
                        value={entry.score}
                        onChange={(e) => {
                          if (e.target.validity.valid)
                            update("score", e.target.value);
                        }}
                      />
                    </td>
                    <td>
                      <input
                        aria-label={`Комментарий, ${member.name}`}
                        placeholder="Напишите комментарий"
                        value={entry.comment}
                        onChange={(e) => update("comment", e.target.value)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className={`${card.panel} ${styles.totals}`}>
        <h2>Оценки за весь период</h2>
        <div
          className={styles.scroll}
          role="region"
          aria-label="Оценки за весь период"
          tabIndex={0}
        >
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Студент</th>
                {points.map((name) => (
                  <th key={name}>{name}</th>
                ))}
                <th>Итоговая оценка</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((member) => {
                const scores = points.map(
                  (name) => grades[name + member.name]?.score,
                );
                const total = scores.every(Boolean)
                  ? Math.round(
                      scores.reduce((sum, score) => sum + Number(score), 0) /
                        scores.length,
                    )
                  : "—";
                return (
                  <tr key={member.name}>
                    <td>{member.name}</td>
                    {scores.map((score, i) => (
                      <td key={points[i]}>{score || "—"}</td>
                    ))}
                    <td>{total}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <div className={styles.artifacts}>
        <section className={card.panel}>
          <h2>Артефакты</h2>
          <dl>
            <div>
              <dt>Артефакт</dt>
              <dd>Ссылка</dd>
            </div>
            {artifacts.map(({ name, url }, i) => (
              <div key={i}>
                <dt>{name}</dt>
                <dd>
                  <a href={url} target="_blank" rel="noreferrer">
                    {url}
                  </a>
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            const next = [
              ...artifacts,
              {
                name: String(fields.get("name")).trim(),
                url: String(fields.get("url")),
              },
            ];
            writeProjects(
              readProjects().map((item) =>
                item.slug === project.slug
                  ? {
                      ...item,
                      artifactsByTeam: {
                        ...item.artifactsByTeam,
                        [team.slug]: next,
                      },
                    }
                  : item,
              ),
            );
            setArtifacts(next);
            e.currentTarget.reset();
          }}
        >
          <input
            name="name"
            placeholder="Артефакт"
            aria-label="Артефакт"
            required
            pattern=".*\S.*"
          />
          <input
            name="url"
            type="url"
            placeholder="Ссылка"
            aria-label="Ссылка"
            required
            pattern="https?://.+"
          />
          <button className={shared.createButton}>Добавить</button>
        </form>
      </div>
    </div>
  );
}
