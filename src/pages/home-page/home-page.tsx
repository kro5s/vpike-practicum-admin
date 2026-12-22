import { useState } from "react";
import { Link } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import {
  useProjects,
  useAssignments,
  assignmentStatus,
  assignmentLabels,
} from "../../data/projects";
import { useList, useToday, type Account } from "../../data/api";
import { practicumInstant } from "../../data/date";
import shared from "../projects-page/projects-page.module.css";
import { useTeams } from "../../data/teams";
import { useMeetings } from "../../data/meetings";
import { AssignTeamDialog } from "./assign-team-dialog";
import addIcon from "../../assets/icons/icon-01.svg";
import searchIcon from "../../assets/icons/student-search.svg";
import chevronIcon from "../../assets/icons/icon-02.svg";
import styles from "./home-page.module.css";
import { useDocumentTitle } from "../../hooks/use-document-title";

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
  const teams = useTeams();
  const projects = useProjects();
  const assignments = useAssignments();
  const curated = new Set(useAssignments(curator).map((a) => a.id));
  const today = useToday();
  const meetings = useMeetings({ starts_from: practicumInstant(today) });
  const rows = assignments.flatMap((a) => {
    const team = teams.find((t) => Number(t.slug) === a.team_id);
    const project = projects.find((p) => Number(p.slug) === a.project_id);
    if (!team || !project) return [];
    const state = assignmentStatus(a, today);
    const term = {
      id: a.id,
      period: a.period_name,
      status: state,
      active: state === "active",
      mine: a.mine,
      members: a.members_count,
    };
    const next = meetings.find(
      (m) =>
        m.project_team_id === a.id &&
        (m.status === "scheduled" || m.status === "inProgress") &&
        Date.parse(m.starts_at) >= Date.now(),
    );
    return [
      {
        team,
        project,
        term,
        curators: project.curatorAccounts,
        continuing: project.status === "continuing",
        nextMeeting: next
          ? [
              new Date(next.date + "T12:00").toLocaleDateString("ru", {
                weekday: "short",
                day: "numeric",
                month: "short",
              }),
              next.start,
            ]
          : undefined,
      },
    ];
  });
  const periods = [...new Set(rows.map((row) => row.term.period))];
  const curators = [...useList<Account>("/accounts?system_role=curator")].sort(
    (a, b) => a.full_name.localeCompare(b.full_name, "ru"),
  );
  const filteredRows = rows.filter(
    ({ team, project, term, curators: assigned }) => {
      const query = search.toLocaleLowerCase("ru").trim();
      const text = `${team.name} ${project.name}`.toLocaleLowerCase("ru");
      return (
        (!query || text.includes(query)) &&
        (!projectSlug || project.slug === projectSlug) &&
        (!curator ||
          assigned.some((a) => a.id === Number(curator)) ||
          curated.has(term.id)) &&
        (!status || term.status === status) &&
        (!onlyMine || term.mine) &&
        (period === "Все периоды" || period === term.period)
      );
    },
  );

  const uniqueTeams = new Set(filteredRows.map((row) => row.team.slug)).size;
  function resetFilters() {
    setSearch("");
    setPeriod("Все периоды");
    setProjectSlug("");
    setCurator("");
    setStatus("");
    setOnlyMine(false);
  }

  function saveAssignment() {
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
              {projects.map((project) => (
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
              {curators.map(({ id, full_name, email }) => (
                <option key={id} value={id}>
                  {full_name} · {email}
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
              <option value="scheduled">Запланировано</option>
              <option value="paused">Приостановлена</option>
              <option value="completed">Завершена</option>
            </select>
            <img src={chevronIcon} alt="" />
          </label>
          <button className={styles.reset} type="button" onClick={resetFilters}>
            Сбросить
          </button>
        </div>

        <div className={styles.tableMeta}>
          <label
            className={styles.onlyMine}
            title="Я куратор проекта или назначения команды"
          >
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(event) => setOnlyMine(event.target.checked)}
            />
            Только мои
          </label>
          <span>
            {uniqueTeams} {teamCount(uniqueTeams)}
          </span>
        </div>

        <div
          className={`${styles.tableScroll} ${shared.stacked}`}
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
                <th scope="col">Кураторы проекта</th>
                <th scope="col">Состав за период</th>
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
                  <tr key={term.id}>
                    <th scope="row">
                      <Link
                        className={styles.teamLink}
                        to={`/teams/${team.slug}?${new URLSearchParams({ project: project.slug, period: term.period, assignment: String(term.id) })}`}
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
                    <td data-label="Кураторы проекта">
                      {assigned.length ? (
                        <ol>
                          {assigned.map(({ id, full_name }) => (
                            <li key={id}>{full_name}</li>
                          ))}
                        </ol>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td data-label="Состав за период">{term.members}</td>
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
                        {assignmentLabels[term.status]}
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
