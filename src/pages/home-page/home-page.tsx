import { useState } from "react";
import { Link } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import { readProjects, writeProjects, type Project } from "../../data/projects";
import { readTeams } from "../../data/teams";
import { AssignTeamDialog } from "./assign-team-dialog";
import addIcon from "../../assets/icons/icon-01.svg";
import searchIcon from "../../assets/icons/student-search.svg";
import chevronIcon from "../../assets/icons/icon-02.svg";
import styles from "./home-page.module.css";
import { useDocumentTitle } from "../../hooks/use-document-title";

const nextMeetingByTeam: Record<string, [string, string]> = {
  datapulse: ["вт, 13 окт", "16:00"],
  architects: ["ср, 14 окт", "12:30"],
  cloudnine: ["пт, 16 окт", "11:00"],
};

function teamCount(count: number) {
  switch (new Intl.PluralRules("ru").select(count)) {
    case "one":
      return "команда";
    case "few":
      return "команды";
    default:
      return "команд";
  }
}

export function HomePage() {
  useDocumentTitle("Главная");
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("Все периоды");
  const [projectSlug, setProjectSlug] = useState("");
  const [curator, setCurator] = useState("");
  const [status, setStatus] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [teams] = useState(readTeams);
  const [projects, setProjects] = useState(readProjects);

  const rows = projects.flatMap((project) =>
    project.teamsByPeriod
      .filter((term) => term.active === project.active)
      .flatMap((term) =>
        teams
          .filter(
            (team) =>
              term.teams.includes(team.name) && (!term.active || team.active),
          )
          .map((team) => ({
            team,
            project,
            term,
            curators: project.curators,
            nextMeeting: term.active ? nextMeetingByTeam[team.slug] : undefined,
            continuing:
              term.active &&
              project.teamsByPeriod.some(
                (previous) =>
                  !previous.active && previous.teams.includes(team.name),
              ),
          })),
      ),
  );
  const periods = [...new Set(rows.map((row) => row.term.period))];
  const curators = [...new Set(rows.flatMap((row) => row.curators))].sort(
    (a, b) => a.localeCompare(b, "ru"),
  );
  const filteredRows = rows.filter(
    ({ team, project, term, curators: assigned }) => {
      const query = search.toLocaleLowerCase("ru").trim();
      const text = `${team.name} ${project.name}`.toLocaleLowerCase("ru");
      return (
        (!query || text.includes(query)) &&
        (!projectSlug || project.slug === projectSlug) &&
        (!curator || assigned.includes(curator)) &&
        (!status || term.active === (status === "active")) &&
        (!onlyMine || project.mine) &&
        (period === "Все периоды" || period === term.period)
      );
    },
  );

  function resetFilters() {
    setSearch("");
    setPeriod("Все периоды");
    setProjectSlug("");
    setCurator("");
    setStatus("");
    setOnlyMine(false);
  }

  function saveAssignment(updated: Project) {
    const next = projects.map((project) =>
      project.slug === updated.slug ? updated : project,
    );
    writeProjects(next);
    setProjects(next);
    setIsAssigning(false);
    resetFilters();
  }

  return (
    <div className={styles.application}>
      <AppSidebar />
      <AppTopbar />
      <main className={styles.main}>
        <div className={styles.heading}>
          <div>
            <h1>Проекты команд</h1>
            <p>{period}</p>
          </div>
          <button
            className={styles.primaryButton}
            type="button"
            onClick={() => setIsAssigning(true)}
          >
            <img src={addIcon} alt="" /> Добавить команду в проект
          </button>
        </div>

        <div className={styles.toolbar}>
          <label className={styles.search}>
            <img src={searchIcon} alt="" />
            <input
              aria-label="Название команды или проекта"
              placeholder="Название команды или проекта"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className={styles.select}>
            <select
              aria-label="Период"
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
            >
              <option>Все периоды</option>
              {periods.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
            <img src={chevronIcon} alt="" />
          </label>
          <label className={`${styles.select} ${styles.projectSelect}`}>
            <select
              aria-label="Проект"
              value={projectSlug}
              onChange={(event) => setProjectSlug(event.target.value)}
            >
              <option value="">Все проекты</option>
              {projects
                .filter((project) => project.teamsByPeriod.length > 0)
                .map((project) => (
                  <option value={project.slug} key={project.slug}>
                    {project.name}
                  </option>
                ))}
            </select>
            <img src={chevronIcon} alt="" />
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
                  {name.split(" ").slice(0, 2).join(" ")}
                </option>
              ))}
            </select>
            <img src={chevronIcon} alt="" />
          </label>
          <label className={styles.select}>
            <select
              aria-label="Статус команды"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">Любой статус</option>
              <option value="active">Активна</option>
              <option value="inactive">Завершена</option>
            </select>
            <img src={chevronIcon} alt="" />
          </label>
          <button className={styles.reset} type="button" onClick={resetFilters}>
            Сбросить
          </button>
        </div>

        <div className={styles.tableMeta}>
          <label className={styles.onlyMine}>
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(event) => setOnlyMine(event.target.checked)}
            />
            Только мои
          </label>
          <span>
            {filteredRows.length} {teamCount(filteredRows.length)}
          </span>
        </div>

        <div
          className={styles.tableScroll}
          role="region"
          aria-label="Проекты команд"
          tabIndex={0}
        >
          <table className={styles.table}>
            <caption className={styles.visuallyHidden}>
              Проекты команд за выбранный период
            </caption>
            <thead>
              <tr>
                <th scope="col">Команда</th>
                <th scope="col">Проект</th>
                <th scope="col">Кураторы</th>
                <th scope="col">Состав</th>
                <th scope="col">Ближайшая встреча</th>
                <th scope="col">Статус</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map(
                ({
                  team,
                  project,
                  term,
                  curators: assigned,
                  nextMeeting,
                  continuing,
                }) => (
                  <tr key={`${team.slug}:${project.slug}:${term.period}`}>
                    <th scope="row">
                      <Link
                        className={styles.teamLink}
                        to={`/teams/${team.slug}?${new URLSearchParams({ project: project.slug, period: term.period })}`}
                      >
                        {team.name}
                      </Link>
                      <small>
                        {team.university} · <br />
                        {term.period}
                      </small>
                    </th>
                    <td data-label="Проект">
                      <Link
                        className={styles.projectLink}
                        to={`/projects/${project.slug}`}
                      >
                        {project.name}
                      </Link>
                      {continuing && (
                        <small className={styles.projectStatus}>
                          Продолжающийся
                        </small>
                      )}
                    </td>
                    <td data-label="Кураторы">
                      {assigned.length ? (
                        <ol>
                          {assigned.map((name) => (
                            <li key={name}>
                              {name.split(" ").slice(0, 2).join(" ")}
                            </li>
                          ))}
                        </ol>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td data-label="Состав">{team.members}</td>
                    <td data-label="Ближайшая встреча">
                      {nextMeeting ? (
                        <>
                          {nextMeeting[0]}
                          <br />
                          {nextMeeting[1]}
                        </>
                      ) : term.active ? (
                        <span
                          className={`${styles.status} ${styles.unassigned}`}
                        >
                          не назначена
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td data-label="Статус">
                      <span
                        className={`${styles.status} ${term.active ? styles.active : styles.inactive}`}
                      >
                        {term.active ? "Активна" : "Завершена"}
                      </span>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
          {filteredRows.length === 0 && (
            <p className={styles.empty}>По выбранным фильтрам команд нет.</p>
          )}
        </div>
      </main>
      {isAssigning && (
        <AssignTeamDialog
          projects={projects}
          teams={teams}
          onClose={() => setIsAssigning(false)}
          onSave={saveAssignment}
        />
      )}
    </div>
  );
}
