import { useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import { readStudents, saveStudent, studentRole } from "../../data/students";
import { readTeams } from "../../data/teams";
import { useDocumentTitle } from "../../hooks/use-document-title";
import { StudentFormModal } from "../students-page/components/new-student-modal";
import listStyles from "../projects-page/projects-page.module.css";
import cardStyles from "../project-card-page/project-card-page.module.css";
import styles from "./student-card-page.module.css";

const studentProject =
  "Веб-приложение для автоматизации учета работы с ВУЗами в рамках проектной деятельности";

export function StudentCardPage() {
  const { studentId } = useParams();
  const [students, setStudents] = useState(readStudents);
  const student = students.find(({ id }) => id === Number(studentId));
  const [editing, setEditing] = useState(false);
  const [history, setHistory] = useState(false);
  useDocumentTitle(student?.name ?? "Студенты");
  if (!student) return <Navigate to="/students" replace />;
  const project =
    student.id === 1
      ? studentProject
      : (readTeams().find((team) => team.name === student.team)?.project ??
        "—");

  return (
    <div className={listStyles.application}>
      <AppSidebar />
      <AppTopbar />
      <main className={listStyles.main}>
        <div className={`${listStyles.heading} ${styles.heading}`}>
          <div>
            <h1>{student.name}</h1>
            <p>{student.university}</p>
          </div>
          <button
            className={listStyles.createButton}
            type="button"
            onClick={() => setEditing(true)}
          >
            Редактировать
          </button>
        </div>

        <div
          className={styles.tabs}
          role="group"
          aria-label="Разделы карточки студента"
        >
          <button
            type="button"
            aria-pressed={!history}
            onClick={() => setHistory(false)}
          >
            Обзор
          </button>
          <button
            type="button"
            aria-pressed={history}
            onClick={() => setHistory(true)}
          >
            История участия
          </button>
        </div>

        <section
          className={`${cardStyles.panel} ${styles.card}`}
          aria-labelledby="student-details-title"
        >
          <h2 id="student-details-title">
            {history ? "История участия" : "Сведения"}
          </h2>
          {history ? (
            <table className={styles.history}>
              <thead>
                <tr>
                  <th scope="col">Период</th>
                  <th scope="col">Команда</th>
                  <th scope="col">Роль</th>
                </tr>
              </thead>
              <tbody>
                {student.terms.map((term, index) => (
                  <tr key={term}>
                    <td>{term}</td>
                    <td>{index === 0 ? student.team : "—"}</td>
                    <td>{index === 0 ? studentRole(student.role) : "—"}</td>
                  </tr>
                ))}
                {!student.terms.length && (
                  <tr>
                    <td colSpan={3}>Нет данных об участии</td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <dl>
              <div>
                <dt>ФИО</dt>
                <dd>{student.name}</dd>
              </div>
              <div>
                <dt>ВУЗ</dt>
                <dd>{student.university}</dd>
              </div>
              <div>
                <dt>Группа</dt>
                <dd>{student.group}</dd>
              </div>
              <div>
                <dt>Текущая команда</dt>
                <dd>{student.team}</dd>
              </div>
              <div>
                <dt>Текущий проект</dt>
                <dd>{project}</dd>
              </div>
              <div>
                <dt>Текущая роль</dt>
                <dd>{studentRole(student.role)}</dd>
              </div>
            </dl>
          )}
        </section>
      </main>
      {editing && (
        <StudentFormModal
          student={student}
          onClose={() => setEditing(false)}
          onSave={(value) => {
            setStudents(saveStudent(value));
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}
