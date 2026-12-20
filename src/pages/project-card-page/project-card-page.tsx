import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import { readProjects, writeProjects } from "../../data/projects";
import type { Project } from "../../data/projects";
import { ProjectFormModal } from "../projects-page/components/project-form-modal";
import type { ProjectDraft } from "../projects-page/components/project-form-modal/project-form-modal";
import styles from "./project-card-page.module.css";
import shared from "../projects-page/projects-page.module.css";
import { readTeams } from "../../data/teams";
import { useDocumentTitle } from "../../hooks/use-document-title";

export function ProjectCardPage() {
  const { projectId } = useParams();
  const [projectList, setProjectList] = useState(readProjects);
  const [isEditing, setIsEditing] = useState(false);
  const project = projectList.find(({ slug }) => slug === projectId);

  const [period, setPeriod] = useState("");
  const selectedPeriod =
    project?.teamsByPeriod.find((item) => item.period === period) ??
    project?.teamsByPeriod[0];
  const teams = readTeams();
  useDocumentTitle(project?.name ?? "Проект");
  if (!project) return <Navigate to="/projects" replace />;
  const projectSlug = project.slug;

  function saveProject(draft: ProjectDraft) {
    const nextProjects: Project[] = projectList.map((item) =>
      item.slug === projectSlug ? { ...item, ...draft } : item,
    );
    setProjectList(nextProjects);
    writeProjects(nextProjects);
    setIsEditing(false);
  }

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
                  value={selectedPeriod.period}
                  onChange={(event) => setPeriod(event.target.value)}
                >
                  {project.teamsByPeriod.map((item) => (
                    <option key={item.period}>{item.period}</option>
                  ))}
                </select>
              )}
            </div>
            {selectedPeriod?.teams.length ? (
              selectedPeriod.teams.map((name) => {
                const team = teams.find((item) => item.name === name);
                const info = (
                  <div>
                    <strong>{name}</strong>
                    <span>{team?.university ?? "—"}</span>
                  </div>
                );
                const status = (
                  <span
                    className={`${shared.status} ${selectedPeriod.active ? shared.active : shared.completed}`}
                  >
                    {selectedPeriod.active ? "Активна" : "Завершена"}
                  </span>
                );
                return team ? (
                  <Link
                    key={name}
                    to={`/teams/${team.slug}?${new URLSearchParams({ project: project.slug, period: selectedPeriod.period })}`}
                    className={styles.item}
                  >
                    {info}
                    {status}
                  </Link>
                ) : (
                  <div className={styles.item} key={name}>
                    {info}
                    {status}
                  </div>
                );
              })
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
          onSave={saveProject}
        />
      )}
    </div>
  );
}
