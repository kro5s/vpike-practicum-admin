import { Link } from "react-router-dom";
import {
  categories,
  categoryIds,
  descriptionExcerpt,
  searchDirectory,
} from "../../data/search";
import styles from "./app-topbar.module.css";

export function SearchSuggestions({
  query,
  onSelect,
}: {
  query: string;
  onSelect: () => void;
}) {
  const results = searchDirectory(query);
  const groups = {
    students: results.students.slice(0, 3).map((student) => ({
      href: `/students/${student.id}`,
      name: student.name,
      description: `${student.university} · гр. ${student.group} · ${student.team}`,
      status: null,
    })),
    teams: results.teams.slice(0, 2).map((team) => ({
      href: `/teams/${team.slug}`,
      name: team.name,
      description: team.project,
      status: team.active ? "Активна" : "Неактивна",
      active: team.active,
    })),
    projects: results.projects.slice(0, 2).map((project) => ({
      href: `/projects/${project.slug}`,
      name: project.name,
      description: descriptionExcerpt(project.description, query),
      status: project.active ? "Активный" : "Завершён",
      active: project.active,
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
              {categories[id]} {results[id].length}
            </h2>
            <Link
              onClick={onSelect}
              to={`/search?${new URLSearchParams({ q: query.trim(), tab: id })}`}
            >
              все {results[id].length} →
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
