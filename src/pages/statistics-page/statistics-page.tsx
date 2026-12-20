import { Link, useParams, useSearchParams } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import { periods, totals, type CuratorReport } from "../../data/statistics";
import { useDocumentTitle } from "../../hooks/use-document-title";
import styles from "./statistics-page.module.css";

const plurals = new Intl.PluralRules("ru");
function plural(count: number, one: string, few: string, many: string) {
  switch (plurals.select(count)) {
    case "one":
      return one;
    case "few":
      return few;
    default:
      return many;
  }
}

function CuratorTable({
  reports,
  search,
}: {
  reports: CuratorReport[];
  search: string;
}) {
  return (
    <div className={styles.tableWrapper}>
      <table className={styles.table} aria-label="Статистика по кураторам">
        <thead>
          <tr>
            <th scope="col">Куратор</th>
            <th scope="col">Проекты</th>
            <th scope="col">Команды</th>
            <th scope="col">Студенты</th>
            <th scope="col">Посещено встреч</th>
          </tr>
        </thead>
        <tbody>
          {reports.map((report) => {
            const { teams, students, attendance } = totals(report);
            return (
              <tr key={report.id}>
                <th scope="row">
                  <Link to={{ pathname: `/statistics/${report.id}`, search }}>
                    {report.name}
                  </Link>
                </th>
                <td>
                  <ol>
                    {report.projects.map((project) => (
                      <li key={project.name}>{project.name}</li>
                    ))}
                  </ol>
                </td>
                <td data-label="Команды">{teams}</td>
                <td data-label="Студенты">{students}</td>
                <td data-label="Посещено встреч">{attendance}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function CuratorDetails({ report }: { report: CuratorReport }) {
  const { projects } = report;
  const { teams, students, attendance } = totals(report);
  const metrics = [
    [projects.length, plural(projects.length, "проект", "проекта", "проектов")],
    [teams, plural(teams, "команда", "команды", "команд")],
    [students, plural(students, "студент", "студента", "студентов")],
    [attendance, "посещено встреч"],
  ];
  return (
    <div className={styles.details}>
      <ul className={styles.metrics} aria-label="Показатели куратора">
        {metrics.map(([value, label]) => (
          <li key={label}>
            <strong>{value}</strong>
            {label}
          </li>
        ))}
      </ul>
      <section className={styles.panel}>
        <h2>Проекты и команды</h2>
        {projects.map((project) => (
          <article className={styles.project} key={project.name}>
            <h3>{project.name}</h3>
            <div className={styles.teams}>
              {project.teams.length === 0 && <span>Нет команд за период</span>}
              {project.teams.map((team) => (
                <div key={team.name} className={styles.team}>
                  <div>
                    <h4>
                      {team.name} · <span>{team.university}</span>
                    </h4>
                    встреч: {team.attended}/{team.meetings}
                  </div>
                  <span
                    className={team.active ? styles.active : styles.inactive}
                  >
                    {team.active ? "Активна" : "Неактивна"}
                  </span>
                </div>
              ))}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

export function StatisticsPage() {
  const { curatorId } = useParams();
  const [params, setParams] = useSearchParams();
  const period =
    periods.find((item) => item.name === params.get("period")) ?? periods[0];
  const { reports } = period;
  const report = reports.find((item) => item.id === curatorId);
  const title = curatorId
    ? periods.flatMap((p) => p.reports).find((item) => item.id === curatorId)
        ?.name
    : undefined;
  useDocumentTitle(title ?? "Статистика");
  const periodPicker = (
    <select
      className={styles.period}
      aria-label="Период"
      value={period.name}
      onChange={(e) => setParams({ period: e.target.value }, { replace: true })}
    >
      {periods.map((item) => (
        <option key={item.name}>{item.name}</option>
      ))}
    </select>
  );
  return (
    <>
      <AppSidebar />
      <AppTopbar />
      <main className={styles.main}>
        {title ? (
          <>
            <div className={styles.heading}>
              <div>
                <h1>{title}</h1>
                {period.name}
              </div>
              {periodPicker}
            </div>
            {report ? (
              <CuratorDetails report={report} />
            ) : (
              <p>Нет данных за выбранный период.</p>
            )}
          </>
        ) : (
          <>
            <h1>Статистика по кураторам</h1>
            <div className={styles.toolbar}>
              {periodPicker}
              <span>
                {reports.length}{" "}
                {plural(reports.length, "куратор", "куратора", "кураторов")}
              </span>
            </div>
            <CuratorTable reports={reports} search={params.toString()} />
          </>
        )}
      </main>
    </>
  );
}
