import { LoadingRow } from "../../components/loading";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import {
  studentView,
  type StudentRead,
  type Membership,
  studentRole,
} from "../../data/students";
import {
  useOverview,
  useRows,
  type University,
  type Page,
} from "../../data/api";
import { useDocumentTitle } from "../../hooks/use-document-title";
import { StudentFormModal } from "../students-page/components/new-student-modal";
import listStyles from "../projects-page/projects-page.module.css";
import cardStyles from "../project-card-page/project-card-page.module.css";
import styles from "./student-card-page.module.css";

export function StudentCardPage() {
  const { studentId } = useParams();
  const path = "/students/" + Number(studentId);
  const overview = useOverview<{
    student: StudentRead;
    university: University;
    memberships: Page<Membership>;
  }>(path + "/overview", { memberships: "offset" });
  const entries = useRows<{
    period_name: string | null;
    team_name: string;
    role: string;
    starts_on: string;
    ends_on: string | null;
  }>(path + "/history");
  const student = studentView({
    ...overview.student,
    university: overview.university,
    current_memberships: overview.memberships.items,
    periods: [],
  });
  const [editing, setEditing] = useState(false);
  const [history, setHistory] = useState(false);
  useDocumentTitle(student?.name ?? "Студенты");
  const project =
    overview.memberships.items
      .flatMap((m) => m.projects.map((p) => p.project_title))
      .join(", ") || "—";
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
                {!entries ? (
                  <LoadingRow columns={3} />
                ) : (
                  entries.map((entry, index) => (
                    <tr key={index}>
                      <td>{entry.period_name ?? entry.starts_on}</td>
                      <td data-label="Команда">{entry.team_name}</td>
                      <td data-label="Роль">{studentRole(entry.role)}</td>
                    </tr>
                  ))
                )}
                {entries && !entries.length && (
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
          onSave={() => {
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}
