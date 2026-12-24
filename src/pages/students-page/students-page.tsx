import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useRows } from "../../data/api";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import { studentView, type StudentRow } from "../../data/students";
import { useDocumentTitle } from "../../hooks/use-document-title";
import { StudentsFilters } from "./components/students-filters";
import { StudentsTable } from "./components/students-table";
import { StudentFormModal } from "./components/new-student-modal";
import styles from "../projects-page/projects-page.module.css";
import addIcon from "../../assets/icons/icon-01.svg";

export function StudentsPage() {
  useDocumentTitle("Студенты");
  const rows = useRows<StudentRow>("/pages/students");
  const students = rows?.map(studentView) ?? [];
  const teams = useRows<{ id: number; name: string }>("/teams");
  const names = new Map<string, number>();
  for (const t of teams ?? []) names.set(t.name, (names.get(t.name) ?? 0) + 1);
  const teamOptions = new Map(
    (teams ?? []).map((t) => [
      names.get(t.name) === 1 ? t.name : t.name + " · №" + t.id,
      t.id,
    ]),
  );
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [university, setUniversity] = useState("");
  const [team, setTeam] = useState("");
  const [term, setTerm] = useState<string>();
  const [isCreateOpen, setIsCreateOpen] = useState(params.has("create"));
  function closeEditor() {
    setIsCreateOpen(false);
    if (params.has("create")) setParams({}, { replace: true });
  }

  const query = search.trim().toLocaleLowerCase("ru");
  const filteredStudents = students.filter(
    (student) =>
      (!query ||
        `${student.name} ${student.group}`
          .toLocaleLowerCase("ru")
          .includes(query)) &&
      (!university || student.university === university) &&
      (term
        ? student.history.some(
            (p) =>
              p.period_name === term &&
              (!team || p.team_id === teamOptions.get(team)),
          )
        : !team || student.teamIds.includes(teamOptions.get(team)!)),
  );
  const highlightedTerm = term ?? "";
  function resetFilters() {
    setSearch("");
    setUniversity("");
    setTeam("");
    setTerm("");
  }

  return (
    <div className={styles.application}>
      <AppSidebar />
      <AppTopbar />
      <main className={styles.main}>
        <div className={styles.heading}>
          <div>
            <h1>Студенты</h1>
            <p>{term || "Все периоды"}</p>
          </div>
          <button
            className={styles.createButton}
            type="button"
            onClick={() => setIsCreateOpen(true)}
          >
            <img src={addIcon} alt="" />
            Новый студент
          </button>
        </div>
        <StudentsFilters
          students={students}
          teams={[...teamOptions.keys()]}
          search={search}
          onSearchChange={setSearch}
          university={university}
          onUniversityChange={setUniversity}
          team={team}
          onTeamChange={setTeam}
          term={term}

          onTermChange={setTerm}
          onReset={resetFilters}
          count={rows ? filteredStudents.length : undefined}
        />
        <StudentsTable
          loading={!rows || !teams}
          students={filteredStudents}
          activeTerm={highlightedTerm}
        />
      </main>
      {isCreateOpen && (
        <StudentFormModal
          onClose={closeEditor}
          onSave={() => {
            resetFilters();
            closeEditor();
          }}
        />
      )}
    </div>
  );
}
