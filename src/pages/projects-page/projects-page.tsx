import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import { readProjects, writeProjects } from "../../data/projects";
import type { Project } from "../../data/projects";
import addIcon from "../../assets/icons/icon-01.svg";
import { useDocumentTitle } from "../../hooks/use-document-title";
import { ProjectFormModal } from "./components/project-form-modal";
import type { ProjectDraft } from "./components/project-form-modal/project-form-modal";
import searchIcon from "../../assets/icons/student-search.svg";
import chevronIcon from "../../assets/icons/icon-02.svg";
import styles from "./projects-page.module.css";

export function ProjectsPage() {
  useDocumentTitle("Проекты");
  const [projectList, setProjectList] = useState(readProjects);
  const [search, setSearch] = useState("");
  const [curator, setCurator] = useState("");
  const [status, setStatus] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [editor, setEditor] = useState<
    { mode: "create" } | { mode: "edit"; project: Project } | null
  >(null);
  const curators = useMemo(
    () =>
      [...new Set(projectList.flatMap((project) => project.curators))].sort(
        (a, b) => a.localeCompare(b, "ru"),
      ),
    [projectList],
  );

  const visibleProjects = useMemo(
    () =>
      projectList.filter((project) => {
        const query = search.toLocaleLowerCase("ru").trim();
        return (
          (!query ||
            `${project.name} ${project.description}`
              .toLocaleLowerCase("ru")
              .includes(query)) &&
          (!onlyMine || project.mine) &&
          (!curator || project.curators.includes(curator)) &&
          (!status || project.active === (status === "active"))
        );
      }),
    [curator, onlyMine, projectList, search, status],
  );

  function resetFilters() {
    setSearch("");
    setCurator("");
    setStatus("");
    setOnlyMine(false);
  }

  function saveProject(draft: ProjectDraft) {
    let nextProjects: Project[];

    if (editor?.mode === "edit") {
      nextProjects = projectList.map((project) =>
        project.slug === editor.project.slug
          ? { ...project, ...draft }
          : project,
      );
    } else {
      const baseSlug =
        draft.name
          .toLocaleLowerCase("ru")
          .normalize("NFKD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9а-я]+/gi, "-")
          .replace(/^-|-$/g, "") || "project";
      const slug = projectList.some((project) => project.slug === baseSlug)
        ? `${baseSlug}-${Date.now()}`
        : baseSlug;
      nextProjects = [
        ...projectList,
        {
          ...draft,
          slug,
          teamsCount: 0,
          currentTeams: [],
          teamsByPeriod: [],
          mine: true,
        },
      ];
    }

    setProjectList(nextProjects);
    writeProjects(nextProjects);
    setEditor(null);
  }

  return (
    <div className={styles.application}>
      <AppSidebar />
      <AppTopbar />
      <main className={styles.main}>
        <div className={styles.heading}>
          <div>
            <h1>Проекты</h1>
            <p>Все кураторы</p>
          </div>
          <button
            className={styles.createButton}
            type="button"
            onClick={() => setEditor({ mode: "create" })}
          >
            <img src={addIcon} alt="" /> <span>Новый проект</span>
          </button>
        </div>

        <div className={styles.toolbar}>
          <label className={styles.search}>
            <img src={searchIcon} alt="" />
            <input
              aria-label="Название или описание"
              placeholder="Название или описание"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className={styles.select}>
            <select
              aria-label="Куратор"
              value={curator}
              onChange={(event) => setCurator(event.target.value)}
            >
              <option value="">Все кураторы</option>
              {curators.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <img src={chevronIcon} alt="" />
          </label>
          <label className={styles.select}>
            <select
              aria-label="Статус проекта"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">Любой статус</option>
              <option value="active">Активный</option>
              <option value="completed">Завершен</option>
            </select>
            <img src={chevronIcon} alt="" />
          </label>
          <button className={styles.reset} type="button" onClick={resetFilters}>
            Сбросить
          </button>
        </div>
        <div className={styles.summary}>
          <label className={styles.onlyMine}>
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(event) => setOnlyMine(event.target.checked)}
            />
            Только мои
          </label>
          <span>
            {visibleProjects.length}{" "}
            {visibleProjects.length === 1
              ? "проект"
              : visibleProjects.length >= 2 && visibleProjects.length <= 4
                ? "проекта"
                : "проектов"}
          </span>
        </div>
        <div
          className={styles.tableScroll}
          role="region"
          aria-label="Список проектов"
          tabIndex={0}
        >
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Проект</th>
                <th>Кураторы</th>
                <th>Команды сейчас</th>
                <th>Всего команд</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {visibleProjects.map((project) => (
                <tr key={project.slug}>
                  <td>
                    <Link to={`/projects/${project.slug}`}>{project.name}</Link>
                  </td>
                  <td data-label="Кураторы">
                    {project.curators.length ? (
                      <ol>
                        {project.curators.map((name) => (
                          <li key={name}>
                            {name.split(" ").slice(0, 2).join(" ")}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td data-label="Команды сейчас">
                    {project.currentTeams.length ? (
                      <ol>
                        {project.currentTeams.map((team) => (
                          <li key={team}>{team}</li>
                        ))}
                      </ol>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td data-label="Всего команд" className={styles.teamsCount}>
                    {project.teamsCount}
                  </td>
                  <td data-label="Статус">
                    <span
                      className={`${styles.status} ${project.active ? styles.active : styles.completed}`}
                    >
                      {project.active ? "Активный" : "Завершён"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
      {editor && (
        <ProjectFormModal
          project={editor.mode === "edit" ? editor.project : undefined}
          onClose={() => setEditor(null)}
          onSave={saveProject}
        />
      )}
    </div>
  );
}
