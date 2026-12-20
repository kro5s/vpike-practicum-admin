import { useState } from "react";
import { readStudents, studentRole } from "../../data/students";
import { getRoster, readTeams, type Member, type Team } from "../../data/teams";
import { FormDialog } from "../projects-page/components/project-form-modal/form-dialog";
import styles from "./teams-page.module.css";

type Props = {
  team?: Team;
  onClose: () => void;
  onSave: (team: Team) => void;
};

const roles = [
  "Тимлид",
  "Аналитик",
  "Backend",
  "Frontend",
  "Дизайнер",
  "Тестировщик",
];

export function TeamFormModal({ team, onClose, onSave }: Props) {
  const [students] = useState(readStudents);
  const [name, setName] = useState(team?.name ?? "");
  const [university, setUniversity] = useState(team?.university ?? "");
  const [query, setQuery] = useState("");
  const unknownMembers = team
    ? Math.max(team.members - getRoster(team).length, 0)
    : 0;
  const [members, setMembers] = useState<Member[]>(() =>
    team
      ? [...getRoster(team)].sort((a, b) => a.name.localeCompare(b.name, "ru"))
      : [],
  );
  const search = query.trim().toLocaleLowerCase("ru");
  const results = search
    ? students.filter(
        (student) =>
          `${student.name} ${student.group}`
            .toLocaleLowerCase("ru")
            .includes(search) && !members.some((m) => m.name === student.name),
      )
    : [];
  return (
    <FormDialog
      className={members.length ? styles.edit : styles.create}
      title={team ? "Редактировать" : "Новая команда"}
      submit={team ? "Сохранить" : "Создать"}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        onSave({
          ...(team ?? {
            slug: crypto.randomUUID(),
            active: true,
            mine: true,
            project: "—",
          }),
          name: name.trim(),
          university,
          roster: members,
          members: members.length + unknownMembers,
        });
      }}
    >
      <label>
        Название
        <input
          required
          pattern=".*\S.*"
          placeholder="Введите название команды"
          value={name}
          onChange={(e) => {
            const duplicate = readTeams().some(
              (item) =>
                item.slug !== team?.slug &&
                item.name.toLowerCase() === e.target.value.trim().toLowerCase(),
            );
            e.target.setCustomValidity(
              duplicate ? "Команда с таким названием уже существует" : "",
            );
            setName(e.target.value);
          }}
        />
      </label>
      <label>
        Вуз
        <select
          required
          value={university}
          onChange={(e) => setUniversity(e.target.value)}
        >
          <option value="" disabled>
            Выберите вуз из списка
          </option>
          <option>НИУ ВШЭ</option>
          <option>УрГЭУ</option>
          <option>УрФУ</option>
        </select>
      </label>
      <label>
        Состав
        <input
          type="search"
          placeholder="Поиск по ФИО или группе"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {search && (
        <div className={styles.results}>
          {results.length
            ? results.map((student) => (
                <button
                  type="button"
                  key={student.id}
                  onClick={() => {
                    setMembers([
                      ...members,
                      {
                        name: student.name,
                        group: student.group,
                        role: student.role === "—" ? "Тимлид" : student.role,
                        practices: [],
                      },
                    ]);
                    setQuery("");
                  }}
                >
                  {student.name} · {student.group}
                </button>
              ))
            : "Студентов не найдено"}
        </div>
      )}
      {!!members.length && (
        <div
          className={styles.roster}
          role="region"
          aria-label="Студенты команды"
          tabIndex={0}
        >
          <div>
            <span>ФИО</span>
            <span>Вуз / Группа</span>
            <span>Роль</span>
          </div>
          {members.map((member) => (
            <div key={member.name}>
              <span>{member.name}</span>
              <span>
                <small>{university}</small>
                {member.group}
              </span>
              <select
                aria-label={`Роль, ${member.name}`}
                value={member.role}
                onChange={(e) =>
                  setMembers(
                    members.map((m) =>
                      m === member ? { ...m, role: e.target.value } : m,
                    ),
                  )
                }
              >
                {[...new Set([member.role, ...roles])].map((role) => (
                  <option key={role} value={role}>
                    {studentRole(role)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={`Удалить из команды, ${member.name}`}
                onClick={() => setMembers(members.filter((m) => m !== member))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      {unknownMembers > 0 && (
        <small>Участники без данных о составе — {unknownMembers}</small>
      )}
    </FormDialog>
  );
}
