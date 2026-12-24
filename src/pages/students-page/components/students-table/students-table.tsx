import { LoadingRow } from "../../../../components/loading";
import { Link } from "react-router-dom";
import { type Student, studentRole } from "../../../../data/students";
import listStyles from "../../../projects-page/projects-page.module.css";
import styles from "./students-table.module.css";

export function StudentsTable({
  students,
  activeTerm,
  loading,
}: {
  students: Student[];
  activeTerm: string;
  loading: boolean;
}) {
  return (
    <div
      className={`${listStyles.tableScroll} ${styles.students}`}
      role="region"
      aria-label="Список студентов"
      tabIndex={0}
    >
      <table className={listStyles.table}>
        <thead>
          <tr>
            <th scope="col">ФИО</th>
            <th scope="col">Вуз</th>
            <th scope="col">Группа</th>
            <th scope="col">Текущая команда</th>
            <th scope="col">Текущая роль</th>
            <th scope="col">Периоды участия</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <LoadingRow columns={6} />
          ) : (
            students.map((student) => (
              <tr key={student.id}>
                <td>
                  <Link to={`/students/${student.id}`}>{student.name}</Link>
                </td>
                <td data-label="Вуз">{student.university}</td>
                <td data-label="Группа">{student.group}</td>
                <td data-label="Текущая команда">{student.team}</td>
                <td data-label="Текущая роль">{studentRole(student.role)}</td>
                <td data-label="Периоды участия">
                  <div className={styles.terms}>
                    {student.terms.map((term) => (
                      <span
                        className={`${styles.term} ${term === activeTerm ? styles.current : ""}`}
                        key={term}
                      >
                        {term}
                      </span>
                    ))}
                    {!student.terms.length && "—"}
                  </div>
                </td>
              </tr>
            ))
          )}
          {!loading && !students.length && (
            <tr>
              <td colSpan={6} className={styles.empty}>
                Студенты не найдены
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
