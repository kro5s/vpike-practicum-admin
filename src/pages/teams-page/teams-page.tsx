import { LoadingRow } from "../../components/loading";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import { useTeamRows } from "../../data/teams";
import addIcon from "../../assets/icons/icon-01.svg";
import { useDocumentTitle } from "../../hooks/use-document-title";
import { TeamFormModal } from "./team-form-modal";
import listStyles from "../projects-page/projects-page.module.css";
import styles from "./teams-page.module.css";
import searchIcon from "../../assets/icons/student-search.svg";
import chevronIcon from "../../assets/icons/icon-02.svg";

export function TeamsPage() {
  useDocumentTitle("Команды");

  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(params.has("create"));
  function closeEditor() {
    setCreating(false);
    if (params.has("create")) setParams({}, { replace: true });
  }
  const [search, setSearch] = useState("");
  const [university, setUniversity] = useState("");
  const [status, setStatus] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);

  const data = useTeamRows(onlyMine);
  const loading = !data;
  const teams = data ?? [];
  const visibleTeams = useMemo(
    () =>
      teams.filter((team) => {
        const query = search.toLocaleLowerCase("ru").trim();
        return (
          (!query || team.name.toLocaleLowerCase("ru").includes(query)) &&
          (!university || team.university === university) &&
          (!status || team.active === (status === "Активные"))
        );
      }),
    [teams, onlyMine, search, status, university],
  );

  function reset() {
    setSearch("");
    setUniversity("");
    setStatus("");
    setOnlyMine(false);
  }

  return (
    <div className={listStyles.application}>
      <AppSidebar />
      <AppTopbar />
      <main className={listStyles.main}>
        <div className={listStyles.heading}>
          <div>
            <h1>Команды</h1>
            <p>Все периоды</p>
          </div>
          <button
            className={listStyles.createButton}
            type="button"
            onClick={() => setCreating(true)}
          >
            <img src={addIcon} alt="" /> <span>Новая команда</span>
          </button>
        </div>
        <div className={`${listStyles.toolbar} ${styles.filters}`}>
          <label className={listStyles.search}>
            <img src={searchIcon} alt="" />
            <input
              aria-label="Название команды"
              placeholder="Название команды"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className={listStyles.select}>
            <select
              aria-label="Вуз"
              value={university}
              onChange={(event) => setUniversity(event.target.value)}
            >
              <option value="">Все вузы</option>
              {[
                ...new Set(
                  teams.map((t) => t.university).filter((name) => name !== "—"),
                ),
              ].map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
            <img src={chevronIcon} alt="" />
          </label>
          <label className={listStyles.select}>
            <select
              aria-label="Статус"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">Любой статус</option>
              <option>Активные</option>
              <option>Неактивные</option>
            </select>
            <img src={chevronIcon} alt="" />
          </label>
          <button className={listStyles.reset} onClick={reset}>
            Сбросить
          </button>
        </div>
        <div className={listStyles.summary}>
          <label className={listStyles.onlyMine}>
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(event) => setOnlyMine(event.target.checked)}
            />
            Только мои
          </label>
          {!loading && (
            <span>
              {visibleTeams.length}{" "}
              {visibleTeams.length === 1
                ? "команда"
                : visibleTeams.length >= 2 && visibleTeams.length <= 4
                  ? "команды"
                  : "команд"}
            </span>
          )}
        </div>
        <div
          className={`${listStyles.tableScroll} ${styles.teams}`}
          role="region"
          aria-label="Список команд"
          tabIndex={0}
        >
          <table className={listStyles.table}>
            <thead>
              <tr>
                <th>Команда</th>
                <th>ВУЗ</th>
                <th>Состав</th>
                <th>Активный проект</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <LoadingRow columns={5} />
              ) : (
                visibleTeams.map((team) => (
                  <tr key={team.slug}>
                    <td>
                      <Link to={`/teams/${team.slug}`}>{team.name}</Link>
                    </td>
                    <td data-label="Вуз">{team.university}</td>
                    <td data-label="Состав" className={styles.memberCount}>
                      {team.members}
                    </td>
                    <td data-label="Активный проект">{team.project}</td>
                    <td data-label="Статус">
                      <span
                        className={`${listStyles.status} ${team.active ? listStyles.active : listStyles.completed}`}
                      >
                        {team.active ? "Активна" : "Неактивна"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          {!loading && !visibleTeams.length && (
            <p className={listStyles.empty}>Команды не найдены.</p>
          )}
        </div>
      </main>
      {creating && (
        <TeamFormModal
          onClose={closeEditor}
          onSave={() => {
            reset();
            closeEditor();
          }}
        />
      )}
    </div>
  );
}
