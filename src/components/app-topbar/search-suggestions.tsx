import { Spinner } from "../loading";
import { Link } from "react-router-dom";
import {
  categories,
  categoryIds,
  descriptionExcerpt,
  useSuggestions,
} from "../../data/search";
import styles from "./app-topbar.module.css";

export function SearchSuggestions({
  query,
  onSelect,
}: {
  query: string;
  onSelect: () => void;
}) {
  const { data: results, error } = useSuggestions(query);
  if (!results)
    return (
      <div className={styles.suggestions} role="status">
        {error?.message ?? <Spinner compact />}
      </div>
    );
  const groups = {
    students: results.students.items.slice(0, 3).map((student) => ({
      href: `/students/${student.id}`,
      name: student.full_name,
      description: student.study_group,
      status: null,
    })),
    teams: results.teams.items.slice(0, 2).map((team) => ({
      href: `/teams/${team.id}`,
      name: team.name,
      description: "",
      status: null,
    })),
    projects: results.projects.items.slice(0, 2).map((project) => ({
      href: `/projects/${project.id}`,
      name: project.title,
      description: descriptionExcerpt(project.description, query),
      status: project.status !== "completed" ? "Активный" : "Завершён",
      active: project.status !== "completed",
    })),
  };
  const ids = categoryIds.filter((id) => groups[id].length);
  return (
    <div className={styles.suggestions} id="search-suggestions">
      {!ids.length && <p role="status">Совпадений нет</p>}
      {ids.map((id) => (
        <section key={id}>
          <div className={styles.groupTitle}>
            <h2>
              {categories[id]} {results[id].total}
            </h2>
            <Link
              onClick={onSelect}
              to={`/search?${new URLSearchParams({ q: query.trim(), tab: id })}`}
            >
              все {results[id].total} →
            </Link>
          </div>
          {groups[id].map((item) => (
            <Link
              className={styles.suggestion}
              to={item.href}
              onClick={onSelect}
              key={item.href}
            >
              <div>
                <span>{item.name}</span>
                <small>{item.description}</small>
              </div>
              {item.status && (
                <span className={item.active ? styles.active : styles.inactive}>
                  {item.status}
                </span>
              )}
            </Link>
          ))}
        </section>
      ))}
    </div>
  );
}
