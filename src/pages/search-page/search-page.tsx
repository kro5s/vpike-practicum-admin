import { Spinner } from "../../components/loading";
import shared from "../projects-page/projects-page.module.css";
import { studentRole } from "../../data/students";
import { Link, useSearchParams } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import {
  categories,
  categoryIds,
  descriptionExcerpt,
  useDirectory,
  type Category,
} from "../../data/search";
import { useDocumentTitle } from "../../hooks/use-document-title";
import styles from "./search-page.module.css";

const columns = {
  students: ["Студент", "Вуз", "Группа", "Текущая команда", "Текущая роль"],
  teams: ["Команда", "Вуз", "Активный проект", "Состав", "Статус"],
  projects: ["Проект / Описание", "Статус"],
};

type Results = ReturnType<typeof useDirectory>;
function ResultRows({
  id,
  results,
  query,
  limit,
}: {
  id: Category;
  results: Results;
  query: string;
  limit?: number;
}) {
  if (id === "students")
    return results.students.slice(0, limit).map((student) => (
      <tr key={student.id}>
        <th scope="row">
          <Link to={`/students/${student.id}`}>{student.name}</Link>
        </th>
        <td data-label={columns[id][1]}>{student.university}</td>
        <td data-label={columns[id][2]}>{student.group}</td>
        <td data-label={columns[id][3]}>{student.team}</td>
        <td data-label={columns[id][4]}>{studentRole(student.role)}</td>
      </tr>
    ));
  if (id === "teams")
    return results.teams.slice(0, limit).map((team) => (
      <tr key={team.slug}>
        <th scope="row">
          <Link to={`/teams/${team.slug}`}>{team.name}</Link>
        </th>
        <td data-label={columns[id][1]}>{team.university}</td>
        <td data-label={columns[id][2]}>{team.project}</td>
        <td data-label={columns[id][3]}>{team.members}</td>
        <td data-label={columns[id][4]}>
          <span className={team.active ? styles.active : styles.inactive}>
            {team.active ? "Активна" : "Неактивна"}
          </span>
        </td>
      </tr>
    ));
  return results.projects.slice(0, limit).map((project) => (
    <tr key={project.slug}>
      <th scope="row">
        <Link to={`/projects/${project.slug}`}>{project.name}</Link>
        <small title={project.description}>
          {descriptionExcerpt(project.description, query)}
        </small>
      </th>
      <td data-label={columns[id][1]}>
        <span className={project.active ? styles.active : styles.inactive}>
          {project.active ? "Активный" : "Завершён"}
        </span>
      </td>
    </tr>
  ));
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const tab = categoryIds.find((id) => id === params.get("tab"));
  useDocumentTitle(query ? `Поиск: ${query}` : "Поиск");
  const results = useDirectory(query);
  const visible = (tab ? [tab] : categoryIds).filter(
    (id) => results[id].length,
  );
  const select = (id?: Category) =>
    setParams(id ? { q: query, tab: id } : { q: query });

  return (
    <>
      <AppSidebar />
      <AppTopbar
        value={query}
        onChange={(value) =>
          setParams(tab ? { q: value, tab } : { q: value }, { replace: true })
        }
      />
      <main className={styles.main}>
        <h1>Поиск по запросу: {query || "—"}</h1>
        <div
          className={styles.tabs}
          role="group"
          aria-label="Тип результатов поиска"
        >
          <button type="button" aria-pressed={!tab} onClick={() => select()}>
            Все
          </button>
          {categoryIds.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === tab}
              onClick={() => select(id)}
            >
              {categories[id]}
            </button>
          ))}
        </div>
        {!visible.length && (
          <p className={styles.empty} role="status">
            {results.error?.message ??
              (results.loading ? (
                <Spinner />
              ) : query.trim().length < 2 ? (
                "Введите минимум два символа, чтобы начать поиск."
              ) : (
                "Совпадений нет."
              ))}
          </p>
        )}
        {visible.map((id) => {
          const count = results[id].length;
          return (
            <section key={id} className={styles.resultsCard}>
              <div className={styles.heading}>
                <h2 id={id}>
                  {categories[id]} <span>{count}</span>
                </h2>
                {!tab && count > 4 && (
                  <button type="button" onClick={() => select(id)}>
                    Показать все →
                  </button>
                )}
              </div>
              <div
                className={`${styles.tableScroll} ${shared.stacked}`}
                role="region"
                aria-labelledby={id}
                tabIndex={0}
              >
                <table className={styles[id]} aria-labelledby={id}>
                  <thead>
                    <tr>
                      {columns[id].map((title) => (
                        <th key={title} scope="col">
                          {title}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <ResultRows
                      id={id}
                      query={query}
                      results={results}
                      limit={tab ? undefined : 4}
                    />
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </main>
    </>
  );
}
