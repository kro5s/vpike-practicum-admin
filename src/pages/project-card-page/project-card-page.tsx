import { useTeams } from "../../data/teams";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import {
  assignmentLabels,
  assignmentStatus,
  useProject,
} from "../../data/projects";
import { useToday } from "../../data/api";
import { ProjectFormModal } from "../projects-page/components/project-form-modal";
import styles from "./project-card-page.module.css";
import shared from "../projects-page/projects-page.module.css";

import { useDocumentTitle } from "../../hooks/use-document-title";

export function ProjectCardPage() {
  const { projectId } = useParams();
  const today = useToday();
  const { project, periods, assignments } = useProject(Number(projectId));
  const universities = new Map(
    useTeams().map((t) => [Number(t.slug), t.university]),
  );
  const [isEditing, setIsEditing] = useState(false);
  const [params, setParams] = useSearchParams();
  const period = params.get("period") ?? "";
  const selectedPeriod = periods.includes(period) ? period : periods[0];
  const rows = assignments.filter((a) => a.period_name === selectedPeriod);
  useDocumentTitle(project.name);
  return (
    <div className={shared.application}>
      <AppSidebar />
      <AppTopbar />
      <main className={shared.main}>
        <div className={`${shared.heading} ${styles.heading}`}>
          <h1>{project.name}</h1>
          <button
            className={shared.createButton}
            type="button"
            onClick={() => setIsEditing(true)}
          >
            Редактировать
          </button>
        </div>
        <div className={styles.projectCards}>
          <section
            className={styles.panel}
            aria-labelledby="project-teams-title"
          >
            <div className={styles.header}>
              <h2 id="project-teams-title">Команды по периодам</h2>
              {selectedPeriod && (
                <select
                  aria-label="Период"
                  className={shared.period}
                  value={selectedPeriod}
                  onChange={(event) =>
                    setParams({ period: event.target.value }, { replace: true })
                  }
                >
                  {periods.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              )}
            </div>
            {rows.length ? (
              rows.map((row) => (
                <Link
                  key={row.id}
                  to={`/teams/${row.team_id}?${new URLSearchParams({ project: project.slug, period: row.period_name, assignment: String(row.id) })}`}
                  className={styles.item}
                >
                  <div>
                    <strong>{row.team_name}</strong>
                    <span>{universities.get(row.team_id) || "—"}</span>
                  </div>
                  <span
                    className={`${shared.status} ${assignmentStatus(row, today) === "active" ? shared.active : shared.completed}`}
                  >
                    {assignmentLabels[assignmentStatus(row, today)]}
                  </span>
                </Link>
              ))
            ) : (
              <p className={styles.emptyTeams}>Команд пока нет</p>
            )}
          </section>
          <section
            className={styles.panel}
            aria-labelledby="project-details-title"
          >
            <h2 id="project-details-title">О проекте</h2>
            <dl>
              <div>
                <dt>Проект</dt>
                <dd>{project.name}</dd>
              </div>
              <div>
                <dt>Описание</dt>
                <dd>{project.description}</dd>
              </div>
              <div>
                <dt>Ожидаемый результат</dt>
                <dd>{project.expectedResult}</dd>
              </div>
              <div>
                <dt>Кураторы</dt>
                <dd>
                  <ol>
                    {project.curators.map((curator) => (
                      <li key={curator}>{curator}</li>
                    ))}
                  </ol>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </main>
      {isEditing && (
        <ProjectFormModal
          project={project}
          onClose={() => setIsEditing(false)}
          onSave={() => setIsEditing(false)}
        />
      )}
    </div>
  );
}
