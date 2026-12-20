import { useState } from "react";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import { readStudents, saveStudent } from "../../data/students";
import { useDocumentTitle } from "../../hooks/use-document-title";
import { StudentsFilters } from "./components/students-filters";
import { StudentsTable } from "./components/students-table";
import { StudentFormModal } from "./components/new-student-modal";
import styles from "../projects-page/projects-page.module.css";
import addIcon from "../../assets/icons/icon-01.svg";

export function StudentsPage() {
  useDocumentTitle("Студенты");
  const [students, setStudents] = useState(readStudents);
  const [search, setSearch] = useState("");
  const [university, setUniversity] = useState("");
  const [team, setTeam] = useState("");
  const [term, setTerm] = useState<string>();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const query = search.trim().toLocaleLowerCase("ru");
  const filteredStudents = students.filter(
    (student) =>
      (!query ||
        `${student.name} ${student.group}`
          .toLocaleLowerCase("ru")
          .includes(query)) &&
      (!university || student.university === university) &&
      (!team || student.team === team) &&
      (!term || student.terms.includes(term)),
  );
  // The initial all-period list highlights the current term.
  const highlightedTerm = term ?? "Осень 2026";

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
          search={search}
          onSearchChange={setSearch}
          university={university}
          onUniversityChange={setUniversity}
          team={team}
          onTeamChange={setTeam}
          term={term}
          highlightedTerm={highlightedTerm}
          onTermChange={setTerm}
          onReset={resetFilters}
          count={filteredStudents.length}
        />
        <StudentsTable
          students={filteredStudents}
          activeTerm={highlightedTerm}
        />
      </main>
      {isCreateOpen && (
        <StudentFormModal
          onClose={() => setIsCreateOpen(false)}
          onSave={(student) => {
            setStudents(saveStudent(student));
            resetFilters();
            setIsCreateOpen(false);
          }}
        />
      )}
    </div>
  );
}
