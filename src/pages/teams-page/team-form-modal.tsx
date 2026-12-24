import { FormBoundary } from "../../components/loading";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useStudents, studentRole } from "../../data/students";
import {
  api,
  useSave,
  useUniversities,
  useResource,
  useList,
  useToday,
} from "../../data/api";
import { type Member, type TeamDetail as Team } from "../../data/teams";
import { FormDialog } from "../projects-page/components/project-form-modal/form-dialog";
import styles from "./teams-page.module.css";

type Props = {
  team?: Team;
  onClose: () => void;
  onSave: () => void;
};

type Membership = {
  id: number;
  student_id: number;
  joined_on: string;
  left_on: string | null;
  role: string;
};
export function TeamFormModal(props: Props) {
  return (
    <FormBoundary onClose={props.onClose}>
      <LoadedForm {...props} />
    </FormBoundary>
  );
}
function LoadedForm(props: Props) {
  return props.team ? (
    <ExistingTeamForm {...props} team={props.team} />
  ) : (
    <TeamEditor {...props} memberships={[]} />
  );
}
function ExistingTeamForm(props: Props & { team: Team }) {
  const memberships = useList<Membership>(
    "/teams/" + props.team.slug + "/members",
  );
  return <TeamEditor {...props} memberships={memberships} />;
}
function TeamEditor({
  team,
  onClose,
  onSave,
  memberships,
}: Props & { memberships: Membership[] }) {
  const students = useStudents();
  const today = useToday();
  const future = memberships.filter((m) => m.joined_on > today);
  const ends = new Map(memberships.map((m) => [m.id, m.left_on]));
  const cancel = useSave(
    (id: number) => api("/teams/" + team!.slug + "/members/" + id, "DELETE"),
    () => {},
  );
  const universities = useUniversities();
  const roles = useResource<string[]>("/lookups/team-roles").filter(
    (role) => role !== "member",
  );
  const [name, setName] = useState(team?.name ?? "");
  const [university, setUniversity] = useState(
    String(team?.universityId ?? ""),
  );
  const [query, setQuery] = useState("");
  const [original] = useState<Member[]>(() =>
    memberships
      .filter((m) => m.joined_on <= today && (!m.left_on || m.left_on >= today))
      .map((m) => {
        const student = students.find((s) => s.id === m.student_id);
        if (!student)
          throw new Error(
            "Не удалось найти участника команды. Обновите список студентов.",
          );
        return {
          membershipId: m.id,
          studentId: student.id,
          name: student.name,
          group: student.group,
          university: student.university,
          role: roles.includes(m.role) ? m.role : "",
          current: true,
          practices: [],
        };
      }),
  );
  const [members, setMembers] = useState<Member[]>(original);
  const save = useSave(async () => {
    const fields = {
      name: name.trim(),
      university_id: Number(university) || null,
    };
    const additions = members
      .filter((m) => !original.some((o) => o.studentId === m.studentId))
      .map((m) => ({
        student_id: m.studentId,
        role: m.role,
        joined_on: today,
      }));
    if (!team) return api("/teams", "POST", { ...fields, members: additions });
    const changes = original
      .map((m) => {
        const member = members.find((n) => n.studentId === m.studentId);
        if (!member) return { id: m.membershipId, left_on: today };
        if (member.role !== m.role)
          return { id: m.membershipId, role: member.role };
      })
      .filter(Boolean);
    return api("/teams/" + team.slug, "PATCH", {
      ...fields,
      new_members: additions,
      member_updates: changes,
    });
  }, onSave);
  const search = query.trim().toLocaleLowerCase("ru");
  const results = search
    ? students.filter(
        (student) =>
          (!university || student.universityId === Number(university)) &&
          `${student.name} ${student.group}`
            .toLocaleLowerCase("ru")
            .includes(search) &&
          !members.some((m) => m.studentId === student.id) &&
          !future.some((m) => m.student_id === student.id),
      )
    : [];
  return (
    <FormDialog
      pending={save.isPending || cancel.isPending}
      error={save.error ?? cancel.error}
      className={members.length ? styles.edit : styles.create}
      title={team ? "Редактировать" : "Новая команда"}
      submit={team ? "Сохранить" : "Создать"}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <label>
        Название
        <input
          required
          maxLength={200}
          pattern=".*\S.*"
          placeholder="Введите название команды"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
      </label>
      {!students.length && (
        <small>
          Чтобы добавить участника,{" "}
          <Link to="/students?create=1">создайте студента</Link>.
        </small>
      )}
      <label>
        Вуз
        <select
          value={university}
          onChange={(e) => setUniversity(e.target.value)}
        >
          <option value="">Без вуза</option>
          {universities.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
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
                        studentId: student.id,
                        current: true,
                        university: student.university,
                        name: student.name,
                        group: student.group,
                        role: "",
                        practices: [],
                      },
                    ]);
                    setQuery("");
                  }}
                >
                  {student.name} · {student.group} · {student.university} · №
                  {student.id}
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
            <div key={member.studentId}>
              <span>
                {member.name}
                <small>№{member.studentId}</small>
                {member.membershipId && ends.get(member.membershipId) && (
                  <small>По {ends.get(member.membershipId)} включительно</small>
                )}
              </span>
              <span>
                <small>{member.university}</small>
                {member.group}
              </span>
              <select
                required
                aria-label={`Роль, ${member.name}`}
                aria-description={`${member.group} · ${member.university} · №${member.studentId}`}
                value={member.role}
                onChange={(e) =>
                  setMembers(
                    members.map((m) =>
                      m === member ? { ...m, role: e.target.value } : m,
                    ),
                  )
                }
              >
                <option value="" disabled hidden>
                  Выберите роль
                </option>
                {roles.map((role) => (
                  <option key={role} value={role}>
                    {studentRole(role)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={`Удалить из команды, ${member.name}`}
                aria-description={`${member.group} · ${member.university} · №${member.studentId}`}
                disabled={
                  !!member.membershipId &&
                  ends.get(member.membershipId) === today
                }
                onClick={() => setMembers(members.filter((m) => m !== member))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      {future.length > 0 && (
        <section>
          <strong>Будущие вступления</strong>
          {future.map((m) => {
            const student = students.find((s) => s.id === m.student_id);
            return (
              <div key={m.id} className={styles.future}>
                {student?.name} · {student?.group} · №{m.student_id} · с{" "}
                {m.joined_on}
                <button
                  type="button"
                  disabled={cancel.isPending || save.isPending}
                  onClick={() => {
                    if (
                      confirm(
                        "Отменить будущее вступление? Изменение сохранится сразу.",
                      )
                    )
                      cancel.mutate(m.id);
                  }}
                >
                  Отменить вступление
                </button>
              </div>
            );
          })}
        </section>
      )}
    </FormDialog>
  );
}
