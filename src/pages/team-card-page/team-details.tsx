import { useState } from "react";
import { Link } from "react-router-dom";
import { getRoster, saveTeam, type Team } from "../../data/teams";
import { readProjects, writeProjects, type Project } from "../../data/projects";
import { readMeetings } from "../../data/meetings";
import { TeamFormModal } from "../teams-page/team-form-modal";
import styles from "./team-card-page.module.css";
import shared from "../projects-page/projects-page.module.css";
import card from "../project-card-page/project-card-page.module.css";

type Props = { team: Team; project?: Project; period?: string };

export function TeamHeading({
  team,
  project,
  period,
  onEdit,
}: { onEdit?: (teams: Team[]) => void } & Props) {
  const [editing, setEditing] = useState(false);
  const active = project
    ? (project.teamsByPeriod.find((t) => t.period === period)?.active ?? false)
    : team.active;
  function save(updated: Team) {
    if (team.name !== updated.name) {
      const replaceName = (name: string) =>
        name === team.name ? updated.name : name;
      writeProjects(
        readProjects().map((item) => ({
          ...item,
          currentTeams: item.currentTeams.map(replaceName),
          teamsByPeriod: item.teamsByPeriod.map((term) => ({
            ...term,
            teams: term.teams.map(replaceName),
          })),
        })),
      );
    }
    onEdit?.(saveTeam(updated));
    setEditing(false);
  }
  return (
    <div
      className={`${shared.heading} ${project ? styles.projectHeading : card.heading}`}
    >
      <div>
        <div className={styles.titleLine}>
          <h1>{team.name}</h1>
          <span
            className={`${shared.status} ${active ? shared.active : shared.completed}`}
          >
            {active ? "Активна" : "Неактивна"}
          </span>
        </div>
        <p>
          {project
            ? `${project.name} · ${team.university} · ${period}`
            : team.university}
        </p>
      </div>
      {onEdit && (
        <button
          type="button"
          className={shared.createButton}
          onClick={() => setEditing(true)}
        >
          Редактировать
        </button>
      )}
      {editing && (
        <TeamFormModal
          team={team}
          onClose={() => setEditing(false)}
          onSave={save}
        />
      )}
    </div>
  );
}

function assignments(team: Team) {
  const projects = readProjects();
  const assignments = projects
    .flatMap((project) =>
      project.teamsByPeriod
        .filter((term) => term.teams.includes(team.name))
        .map((term) => ({ project, period: term.period, active: term.active })),
    )
    .filter(
      (item, i, list) =>
        i ===
        list.findIndex(
          (other) =>
            other.project.name === item.project.name &&
            other.period === item.period,
        ),
    );
  for (const term of team.history ?? []) {
    const project = projects.find((p) => p.slug === term.projectSlug);
    if (project)
      assignments.push({ project, period: term.period, active: false });
  }
  return assignments;
}

export function ProjectHistory({ team, project, period }: Props) {
  const items = assignments(team).filter(
    (item) => item.project.name !== project?.name || item.period !== period,
  );
  return (
    <section className={card.panel}>
      <h2>{project ? "Другие проекты команды" : "Проекты команды"}</h2>
      {items.map(({ period, project, active }) => (
        <Link
          key={project.slug + period}
          className={card.item}
          to={`/teams/${team.slug}?${new URLSearchParams({ project: project.slug, period })}`}
        >
          <div>
            <strong>{period}</strong>
            {project.name}
          </div>
          <span
            className={`${shared.status} ${active ? shared.active : shared.completed}`}
          >
            {active ? "Активна" : "Завершена"}
          </span>
        </Link>
      ))}
      {!items.length && <p className={card.emptyTeams}>Нет проектов</p>}
    </section>
  );
}

export function UpcomingMeeting({ team, project, period }: Props) {
  const meeting = readMeetings().find(
    (item) =>
      item.teamSlug === team.slug &&
      (!project ||
        (item.projectSlug === project.slug &&
          project.teamsByPeriod.some(
            (t) => t.period === period && t.active,
          ))) &&
      item.status === "scheduled",
  );
  return (
    <section className={card.panel}>
      <h2>Ближайшая встреча</h2>
      {meeting ? (
        <div className={card.item}>
          <time dateTime={`${meeting.date}T${meeting.start}`}>
            {new Date(meeting.date + "T12:00").toLocaleDateString("ru", {
              weekday: "short",
              day: "numeric",
              month: "short",
            })}
            <br />
            {meeting.start}
          </time>
          <Link className={styles.openMeeting} to={`/meetings/${meeting.id}`}>
            Открыть →
          </Link>
        </div>
      ) : (
        <p className={card.emptyTeams}>Нет запланированных встреч</p>
      )}
    </section>
  );
}

export function TeamRoster({ team, project, period }: Props) {
  const history = assignments(team);
  const periods = [...new Set(history.map((item) => item.period))];
  const [selected, setSelected] = useState(
    period ?? periods[0] ?? "Осень 2026",
  );
  const members = [...getRoster(team)];
  if (!project) members.sort((a, b) => a.name.localeCompare(b.name, "ru"));
  const active =
    team.active &&
    (!periods.length ||
      history.some((item) => item.active && item.period === selected));
  return (
    <section
      className={`${card.panel} ${project ? styles.compactRoster : styles.roster}`}
    >
      <div className={card.header}>
        <h2>Текущий состав</h2>
        {!project && periods.length > 0 && (
          <select
            className={shared.period}
            aria-label="Период состава"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {periods.map((term) => (
              <option key={term}>{term}</option>
            ))}
          </select>
        )}
      </div>
      <div
        className={`${styles.scroll} ${shared.stacked}`}
        role="region"
        aria-label="Состав команды"
        tabIndex={0}
      >
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Студент</th>
              <th>Группа</th>
              <th>Роль в команде</th>
              <th>Другие практикумы</th>
              {!project && <th>Статус</th>}
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.name}>
                <td>{member.name}</td>
                <td data-label="Группа">{member.group}</td>
                <td data-label="Роль в команде">{member.role}</td>
                <td data-label="Другие практикумы">
                  <div className={styles.practiceList}>
                    {member.practices.length
                      ? member.practices.map((practice) => (
                          <span key={practice}>{practice}</span>
                        ))
                      : "первый раз"}
                  </div>
                </td>
                {!project && (
                  <td data-label="Статус">
                    <span
                      className={`${shared.status} ${active ? shared.active : shared.completed}`}
                    >
                      {active ? "Активный" : "Завершён"}
                    </span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!members.length && <p className={card.emptyTeams}>Состав не указан</p>}
    </section>
  );
}
