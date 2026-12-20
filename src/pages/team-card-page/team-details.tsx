import { useState } from "react";
import { Link } from "react-router-dom";
import { getRoster, type TeamDetail as Team } from "../../data/teams";
import type { Project } from "../../data/projects";
import { dateKey } from "../../data/date";
import { TeamFormModal } from "../teams-page/team-form-modal";
import styles from "./team-card-page.module.css";
import shared from "../projects-page/projects-page.module.css";
import card from "../project-card-page/project-card-page.module.css";

type Props = { team: Team; project?: Project; period?: string };

export function TeamHeading({
  team,
  project,
  period,
  editable = true,
}: Props & { editable?: boolean }) {
  const [editing, setEditing] = useState(false);
  const active = project
    ? team.history.some(
        (p) =>
          String(p.project_id) === project.slug &&
          p.period_name === period &&
          p.status === "active",
      )
    : team.active;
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
      {editable && (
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
          onSave={() => setEditing(false)}
        />
      )}
    </div>
  );
}

function assignments(team: Team) {
  return team.history.map((p) => ({
    id: p.id,
    period: p.period_name,
    active: p.status === "active",
    status: p.status,
    project: { slug: String(p.project_id), name: p.project_title },
  }));
}
export function ProjectHistory({ team, project, period }: Props) {
  const items = assignments(team).filter(
    (item) => item.project.slug !== project?.slug || item.period !== period,
  );
  return (
    <section className={card.panel}>
      <h2>{project ? "Другие проекты команды" : "Проекты команды"}</h2>
      {items.map(({ id, period, project, active, status }) => (
        <Link
          key={id}
          className={card.item}
          to={`/teams/${team.slug}?${new URLSearchParams({ project: project.slug, period, assignment: String(id) })}`}
        >
          <div>
            <strong>{period}</strong>
            {project.name}
          </div>
          <span
            className={`${shared.status} ${active ? shared.active : shared.completed}`}
          >
            {active
              ? "Активна"
              : status === "paused"
                ? "Приостановлена"
                : "Завершена"}
          </span>
        </Link>
      ))}
      {!items.length && <p className={card.emptyTeams}>Нет проектов</p>}
    </section>
  );
}

export function UpcomingMeeting({ team }: Props) {
  const date = team.next && new Date(team.next.starts_at);
  const meeting =
    date && team.next
      ? {
          id: team.next.id,
          date: dateKey(date),
          start: date.toTimeString().slice(0, 5),
        }
      : null;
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

export function TeamRoster({ team, project }: Props) {
  const members = [...getRoster(team)].sort((a, b) =>
    a.name.localeCompare(b.name, "ru"),
  );
  return (
    <section
      className={`${card.panel} ${project ? styles.compactRoster : styles.roster}`}
    >
      <div className={card.header}>
        <h2>{project ? "Состав за период" : "Текущий состав"}</h2>{" "}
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
              <tr key={member.membershipId}>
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
                      className={`${shared.status} ${member.current ? shared.active : shared.completed}`}
                    >
                      {member.current ? "Активный" : "Завершён"}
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
