import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { readStudents, type Student } from "../../../../data/students";
import { FormDialog } from "../../../projects-page/components/project-form-modal/form-dialog";
import styles from "./new-student-modal.module.css";

type Props = {
  student?: Student;
  onClose: () => void;
  onSave: (student: Student) => void;
};

const exampleName = "Иванов Алексей Сергеевич";
const exampleMatches = [
  { university: "НИУ ВШЭ", group: "БПИ-231" },
  { university: "УрГЭУ", group: "ПИ-23-1" },
];

export function StudentFormModal({ student, onClose, onSave }: Props) {
  const navigate = useNavigate();
  const [students] = useState(readStudents);
  const [last, first, ...middle] = (student?.name ?? exampleName).split(" ");
  const [lastName, setLastName] = useState(last);
  const [firstName, setFirstName] = useState(first);
  const [patronymic, setPatronymic] = useState(middle.join(" "));
  const name = [lastName, firstName, patronymic]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
  const matches = student
    ? []
    : students.filter(
        (item) =>
          item.name.toLocaleLowerCase("ru") === name.toLocaleLowerCase("ru"),
      );
  const possibleMatches: (Pick<Student, "university" | "group"> & {
    id?: number;
  })[] =
    !student && !matches.length && name === exampleName
      ? exampleMatches
      : matches;

  return (
    <FormDialog
      className={styles.modal}
      title={student ? "Редактировать" : "Новый студент"}
      onClose={onClose}
      submit={
        student
          ? "Сохранить"
          : possibleMatches.length
            ? "Всё равно создать новую карточку"
            : "Создать"
      }
      onSubmit={(event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        onSave({
          ...(student ?? { id: Date.now(), team: "—", role: "—", terms: [] }),
          name,
          university: String(values.get("university") || "—"),
          group: String(values.get("group")).trim() || "—",
        });
      }}
    >
      <div className={styles.fields}>
        <label>
          Фамилия
          <input
            required
            pattern=".*\S.*"
            name="lastName"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
          />
        </label>
        <label>
          Имя
          <input
            required
            pattern=".*\S.*"
            name="firstName"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
          />
        </label>
        <label>
          Отчество
          <input
            name="patronymic"
            value={patronymic}
            onChange={(event) => setPatronymic(event.target.value)}
          />
        </label>
        <label>
          Вуз
          <select name="university" defaultValue={student?.university ?? ""}>
            <option value=""></option>
            <option>УРФУ</option>
            <option>НИУ ВШЭ</option>
            <option>УрГЭУ</option>
          </select>
        </label>
        <label>
          Группа
          <input
            name="group"
            defaultValue={student?.group === "—" ? "" : student?.group}
          />
        </label>
      </div>
      {possibleMatches.length > 0 && (
        <section className={styles.matches}>
          <h3>Возможно, студент уже есть в системе</h3>
          <div className={styles.matchHeader}>
            <span>Студент</span>
            <span>Вуз</span>
            <span>Группа</span>
          </div>
          {possibleMatches.map((match) => (
            <div className={styles.matchRow} key={match.id ?? match.university}>
              <span>
                {lastName}
                <br />
                {firstName} {patronymic}
              </span>
              <span>{match.university}</span>
              <span>{match.group}</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (match.id) navigate(`/students/${match.id}`);
                }}
              >
                Это он(а)
              </button>
            </div>
          ))}
        </section>
      )}
    </FormDialog>
  );
}
