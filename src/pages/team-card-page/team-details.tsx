import { MeetingButton } from "../meeting-card-page";
import { useState } from "react";
import { Link } from "react-router-dom";
import { getRoster, type TeamDetail as Team } from "../../data/teams";
import {
  assignmentLabels,
  assignmentStatus,
  type Assignment,
  type Project,
} from "../../data/projects";
import { practicumTime } from "../../data/date";
import { EditAssignmentDialog } from "../home-page/edit-assignment-dialog";
import { TeamFormModal } from "../teams-page/team-form-modal";
import styles from "./team-card-page.module.css";
import shared from "../projects-page/projects-page.module.css";
import card from "../project-card-page/project-card-page.module.css";

type Props = {
  team: Team;
  project?: Project;
  period?: string;
  assignment?: Assignment;
};

export function TeamHeading({
  team,
  project,
  period,
  assignment,
  editable = true,
}: Props & { editable?: boolean }) {
  const [editing, setEditing] = useState(false);
  const status = assignment && assignmentStatus(assignment, team.asOf);
  const active = status ? status === "active" : team.active;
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
            {status
              ? assignmentLabels[status]
              : active
                ? "Активна"
                : "Неактивна"}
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
      {editing && assignment && (
        <EditAssignmentDialog
          assignment={assignment}
          onClose={() => setEditing(false)}
        />
      )}
      {editing && !assignment && (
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
    status: assignmentStatus(p, team.asOf),
    project: { slug: String(p.project_id), name: p.project_title },
  }));
}
export function ProjectHistory({ team, project, assignment }: Props) {
  const items = assignments(team).filter((item) => item.id !== assignment?.id);
  return (
    <section className={card.panel}>
      <h2>{project ? "Другие проекты команды" : "Проекты команды"}</h2>
      {items.map(({ id, period, project, status }) => (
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
            className={`${shared.status} ${status === "active" ? shared.active : shared.completed}`}
          >
            {assignmentLabels[status]}
          </span>
        </Link>
      ))}
      {!items.length && <p className={card.emptyTeams}>Нет проектов</p>}
    </section>
  );
}

export function UpcomingMeeting({ team, assignment }: Props) {
  const next = team.next;
  const meeting =
    next &&
    (next.status === "scheduled" || next.status === "inProgress") &&
    (!assignment || next.project_team_id === assignment.id)
      ? { id: next.id, ...practicumTime(next.starts_at) }
      : null;
  return (
    <section className={card.panel}>
      <h2>Ближайшая встреча</h2>
      {meeting ? (
        <div className={card.item}>
          <time dateTime={next?.starts_at}>
            {new Date(meeting.date + "T12:00").toLocaleDateString("ru", {
              weekday: "short",
              day: "numeric",
              month: "short",
            })}
            <br />
            {meeting.time}
          </time>
          <MeetingButton className={styles.openMeeting} id={meeting.id}>
            Открыть →
          </MeetingButton>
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
                <td>
                  <span>{member.name}</span>
                  <small className={styles.detail}>
                    {member.university} · №{member.studentId}
                  </small>
                </td>
                <td data-label="Группа">{member.group}</td>
                <td data-label="Роль в команде">{member.role}</td>
                <td data-label="Другие практикумы">
                  <div className={styles.practiceList}>
                    {member.practices.length
                      ? member.practices.map((practice) => (
                          <span key={practice}>{practice}</span>
                        ))
                      : "—"}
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
