import { FormBoundary } from "../../../../components/loading";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  api,
  collect,
  useSave,
  useUniversities,
  type University,
} from "../../../../data/api";
import { type StudentRead, type Student } from "../../../../data/students";
import { FormDialog } from "../../../projects-page/components/project-form-modal/form-dialog";
import styles from "./new-student-modal.module.css";

type Props = {
  student?: Student;
  onClose: () => void;
  onSave: () => void;
};

export function StudentFormModal(props: Props) {
  return (
    <FormBoundary onClose={props.onClose}>
      <LoadedForm {...props} />
    </FormBoundary>
  );
}
function LoadedForm({ student, onClose, onSave }: Props) {
  const navigate = useNavigate();
  const universities = useUniversities();
  const [last, first = "", ...middle] = (student?.name ?? "").split(" ");
  const [lastName, setLastName] = useState(student?.last ?? last);
  const [firstName, setFirstName] = useState(student?.first ?? first);
  const [patronymic, setPatronymic] = useState(
    student?.middle ?? middle.join(" "),
  );
  const [adding, setAdding] = useState(!universities.length);
  const createUniversity = useSave(
    (name: string) => api<University>("/universities", "POST", { name }),
    () => setAdding(false),
  );
  const name = [lastName, firstName, patronymic]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
  const tooLong = [...name].length > 200;
  const duplicates = useQuery({
    queryKey: ["api", "duplicates", name, student?.id],
    enabled: !tooLong && !!(firstName.trim() && lastName.trim()),
    queryFn: ({ signal }) =>
      collect<StudentRead & { university: University }>(
        "/students/duplicates/search?full_name=" +
          encodeURIComponent(name) +
          (student ? "&exclude_id=" + student.id : ""),
        signal,
      ),
  });
  const possibleMatches = duplicates.data ?? [];
  const save = useSave(
    (values: FormData) =>
      api(
        "/students" +
          (student ? "/" + student.id : "") +
          (possibleMatches.length ? "?allow_duplicate=true" : ""),
        student ? "PATCH" : "POST",
        {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          middle_name: patronymic.trim() || null,
          study_group: String(values.get("group")).trim(),
          university_id: Number(values.get("university")),
        },
      ),
    onSave,
  );
  return (
    <FormDialog
      className={styles.modal}
      title={student ? "Редактировать" : "Новый студент"}
      onClose={onClose}
      error={
        tooLong
          ? null
          : (save.error ?? duplicates.error ?? createUniversity.error)
      }
      pending={save.isPending || duplicates.isFetching || adding}
      submit={
        possibleMatches.length
          ? student
            ? "Всё равно сохранить"
            : "Всё равно создать новую карточку"
          : student
            ? "Сохранить"
            : "Создать"
      }
      onSubmit={(event) => {
        event.preventDefault();
        if (tooLong || adding || duplicates.isFetching) return;
        const values = new FormData(event.currentTarget);
        save.mutate(values);
      }}
    >
      <div className={styles.fields}>
        <label>
          Фамилия
          <input
            required
            pattern=".*\S.*"
            name="lastName"
            aria-invalid={tooLong}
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
            aria-invalid={tooLong}
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
          />
        </label>
        <label>
          Отчество
          <input
            name="patronymic"
            aria-invalid={tooLong}
            value={patronymic}
            onChange={(event) => setPatronymic(event.target.value)}
          />
        </label>
        {tooLong && (
          <p role="alert">
            Сократите ФИО до 200 символов с учётом пробелов. Сейчас{" "}
            {[...name].length}.
          </p>
        )}
        <label>
          Вуз
          <select
            required
            name="university"
            key={createUniversity.data?.id}
            defaultValue={
              createUniversity.data?.id ?? student?.universityId ?? ""
            }
          >
            <option value=""></option>
            {universities.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Группа
          <input
            required
            name="group"
            pattern=".*\S.*"
            maxLength={100}
            defaultValue={student?.group === "—" ? "" : student?.group}
          />
        </label>
        <button
          className={styles.toggle}
          aria-expanded={adding}
          type="button"
          onClick={() => setAdding(!adding)}
        >
          {adding ? "Отмена" : "+ Добавить вуз"}
        </button>
        {adding && (
          <div className={styles.newUniversity}>
            <label>
              Новый вуз
              <input
                name="newUniversity"
                placeholder="Название вуза"
                maxLength={300}
              />
            </label>
            <button
              type="button"
              disabled={createUniversity.isPending}
              onClick={(e) => {
                const value = String(
                  new FormData(e.currentTarget.form!).get("newUniversity"),
                ).trim();
                if (value) createUniversity.mutate(value);
              }}
            >
              Добавить
            </button>
          </div>
        )}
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
            <div className={styles.matchRow} key={match.id}>
              <span>
                {lastName}
                <br />
                {firstName} {patronymic}
                <small> · №{match.id}</small>
              </span>
              <span>{match.university.name}</span>
              <span>{match.study_group}</span>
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
