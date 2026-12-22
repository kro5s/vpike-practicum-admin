import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, useList, useSave, type Account } from "../../data/api";
import { type Member, type TeamDetail } from "../../data/teams";
import {
  gradeKey,
  parseScore,
  workPath,
  type Grade,
  type Work,
} from "../../data/work";
import { useUnsavedChanges } from "../../hooks/use-unsaved-changes";
import styles from "./team-card-page.module.css";
import shared from "../projects-page/projects-page.module.css";
import card from "../project-card-page/project-card-page.module.css";

type Draft = {
  student: number;
  point: number;
  score: string;
  comment: string;
  error?: string;
  flush?: boolean;
};

const points = [1, 2, 3];

// One writer per unsaved cell. Switching the visible checkpoint doesn't
// unmount it. If typing continues during a PUT, only the newest edit follows.
function GradeWriter({
  assignment,
  draft,
  settle,
}: {
  assignment: number;
  draft: Draft;
  settle: (sent: Draft, error?: string) => void;
}) {
  const client = useQueryClient();
  const key = ["api", workPath(assignment)];
  const { mutate, isPending } = useMutation({
    mutationFn: (d: Draft) =>
      api<Grade>(
        `/project-teams/${assignment}/grades/${d.student}/${d.point}`,
        "PUT",
        {
          score: parseScore(d.score),
          comment: d.comment,
        },
      ),
    onSuccess: async (saved, sent) => {
      await client.cancelQueries({ queryKey: key });
      client.setQueryData<Work>(
        key,
        (work) =>
          work && {
            ...work,
            grades: [
              ...work.grades.filter(
                (g) =>
                  g.student_id !== saved.student_id ||
                  g.checkpoint !== saved.checkpoint,
              ),
              saved,
            ],
          },
      );
      settle(sent);
    },
    onError: (error, sent) => settle(sent, error.message),
  });
  useEffect(() => {
    if (draft.error || isPending) return;
    const timeout = window.setTimeout(
      () => mutate(draft),
      draft.flush ? 0 : 400,
    );
    return () => window.clearTimeout(timeout);
  }, [draft, mutate, isPending]);
  return null;
}

function StudentInfo({ member }: { member: Member }) {
  return (
    <>
      {member.name}
      <small className={styles.detail}>
        {member.group} · {member.university} · №{member.studentId}
      </small>
    </>
  );
}

export function Checkpoints({
  team,
  assignmentId,
  work,
}: {
  team: TeamDetail;
  assignmentId: number;
  work: Work;
}) {
  const [point, setPoint] = useState(3);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [artifactDirty, setArtifactDirty] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const client = useQueryClient();
  const accounts = useList<Account>("/accounts");
  const authors = new Map(accounts.map((a) => [a.id, a.full_name]));
  const grades = new Map(
    work.grades.map((g) => [gradeKey(g.student_id, g.checkpoint), g]),
  );
  const pending = Object.values(drafts);
  useUnsavedChanges(!!pending.length || artifactDirty);

  function settle(sent: Draft, error?: string) {
    setDrafts((old) => {
      const key = gradeKey(sent.student, sent.point);
      const latest = old[key];
      if (
        !latest ||
        latest.score !== sent.score ||
        latest.comment !== sent.comment
      )
        return old;
      const next = { ...old };
      if (error) next[key] = { ...latest, error };
      else delete next[key];
      return next;
    });
  }

  function flush(key: string) {
    setDrafts((old) => {
      const draft = old[key];
      if (!draft || draft.error || draft.flush) return old;
      return { ...old, [key]: { ...draft, flush: true } };
    });
  }

  const artifact = useSave(
    (data: FormData) =>
      api<Work["artifacts"][number]>(
        `/project-teams/${assignmentId}/artifacts`,
        "POST",
        {
          name: String(data.get("name")).trim(),
          url: String(data.get("url")).trim(),
        },
      ),
    (saved) => {
      // A simultaneous grade write can cancel the refetch of this same work
      // record. Keep the confirmed artifact even in that case.
      client.setQueryData<Work>(["api", workPath(assignmentId)], (current) =>
        current && !current.artifacts.some((a) => a.id === saved.id)
          ? { ...current, artifacts: [...current.artifacts, saved] }
          : current,
      );
      form.current?.reset();
      setArtifactDirty(false);
    },
  );

  return (
    <div className={styles.column}>
      {Object.entries(drafts).map(([key, draft]) => (
        <GradeWriter
          key={key}
          assignment={assignmentId}
          draft={draft}
          settle={settle}
        />
      ))}
      <section className={`${card.panel} ${styles.grades}`}>
        <div className={card.header}>
          <div>
            <h2>Оценка участников команды</h2>
            <small role="status">
              {pending.some((d) => d.error)
                ? "Есть несохранённые оценки"
                : pending.length
                  ? "Сохраняем изменения…"
                  : "Оценки общие для всех сотрудников. Изменения сохраняются автоматически."}
            </small>
          </div>
          <select
            className={shared.period}
            aria-label="Контрольная точка"
            value={"КТ-" + point}
            onChange={(e) => setPoint(Number(e.target.value.slice(-1)))}
          >
            {points.map((p) => (
              <option key={p}>КТ-{p}</option>
            ))}
          </select>
        </div>
        {pending
          .filter((d) => d.error && d.point !== point)
          .map((d) => (
            <p role="alert" key={gradeKey(d.student, d.point)}>
              Не сохранена КТ-{d.point}, студент №{d.student}.{" "}
              <button type="button" onClick={() => setPoint(d.point)}>
                Открыть КТ-{d.point}
              </button>
            </p>
          ))}
        <div
          className={`${styles.scroll} ${shared.stacked}`}
          role="region"
          aria-label="Оценка участников"
          tabIndex={0}
        >
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Студент</th>
                <th>Роль в команде</th>
                <th>Оценка</th>
                <th>Комментарий</th>
              </tr>
            </thead>
            <tbody>
              {team.roster.map((member) => {
                const student = member.studentId;
                const id = gradeKey(student, point);
                const grade = grades.get(id);
                const draft = drafts[id];
                const entry = draft ?? {
                  score: grade?.score?.toString() ?? "",
                  comment: grade?.comment ?? "",
                };
                function update(
                  values: { score: string; comment: string },
                  now = false,
                ) {
                  const { score, comment } = values;
                  const error =
                    parseScore(score) === undefined
                      ? "Введите целое число от 0 до 100."
                      : undefined;
                  setDrafts((old) => ({
                    ...old,
                    [id]: { student, point, score, comment, error, flush: now },
                  }));
                }
                const who = [
                  member.group,
                  member.university,
                  "№" + student,
                ].join(" · ");
                return (
                  <tr key={id}>
                    <td>
                      <StudentInfo member={member} />
                    </td>
                    <td data-label="Роль">{member.role}</td>
                    <td data-label="Оценка">
                      <input
                        aria-label={`Оценка, ${member.name}`}
                        aria-description={who}
                        type="text"
                        inputMode="numeric"
                        value={entry.score}
                        aria-invalid={parseScore(entry.score) === undefined}
                        onChange={(e) =>
                          update({ ...entry, score: e.target.value })
                        }
                        onBlur={() => flush(id)}
                      />
                    </td>
                    <td data-label="Комментарий">
                      <input
                        aria-label={`Комментарий, ${member.name}`}
                        aria-description={who}
                        placeholder="Напишите комментарий"
                        maxLength={20000}
                        value={entry.comment}
                        onChange={(e) =>
                          update({ ...entry, comment: e.target.value })
                        }
                        onBlur={() => flush(id)}
                      />
                      {grade && (
                        <small className={styles.detail}>
                          Автор последней записи —{" "}
                          {authors.get(grade.account_id) ?? "сотрудник"} №
                          {grade.account_id}
                        </small>
                      )}
                      {draft?.error && (
                        <div role="alert">
                          {draft.error}{" "}
                          {parseScore(draft.score) !== undefined && (
                            <button
                              type="button"
                              onClick={() => update(draft, true)}
                            >
                              Повторить
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!team.roster.length && (
            <p className={card.emptyTeams}>Нет участников за этот период.</p>
          )}
        </div>
      </section>
      <section className={`${card.panel} ${styles.totals}`}>
        <h2>Оценки за весь период</h2>
        <div
          className={`${styles.scroll} ${shared.stacked}`}
          role="region"
          aria-label="Оценки за весь период"
          tabIndex={0}
        >
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Студент</th>
                {points.map((p) => (
                  <th key={p}>КТ-{p}</th>
                ))}
                <th>Итоговая оценка</th>
              </tr>
            </thead>
            <tbody>
              {team.roster.map((member) => {
                const scores = points.map((p) => {
                  const key = gradeKey(member.studentId, p);
                  const edit = drafts[key];
                  return edit ? parseScore(edit.score) : grades.get(key)?.score;
                });
                const total = scores.every((score) => score != null)
                  ? Math.round(
                      scores.reduce((sum, score) => sum + score, 0) /
                        scores.length,
                    )
                  : "—";
                return (
                  <tr key={member.studentId}>
                    <td>
                      <StudentInfo member={member} />
                    </td>
                    {scores.map((score, i) => (
                      <td data-label={"КТ-" + points[i]} key={points[i]}>
                        {score ?? "—"}
                      </td>
                    ))}
                    <td data-label="Итоговая оценка">{total}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <div className={styles.artifacts}>
        <section className={card.panel}>
          <h2>Артефакты</h2>
          <dl>
            {work.artifacts.map(({ id, name, url }) => (
              <div key={id}>
                <dt>{name}</dt>
                <dd>
                  <a href={url} target="_blank" rel="noreferrer">
                    {url}
                  </a>
                </dd>
              </div>
            ))}
          </dl>
          {!work.artifacts.length && (
            <p className={card.emptyTeams}>Ссылок пока нет.</p>
          )}
        </section>
        <form
          ref={form}
          onInput={(e) =>
            setArtifactDirty(
              [...new FormData(e.currentTarget).values()].some(
                (value) => String(value).trim() !== "",
              ),
            )
          }
          onSubmit={(e) => {
            e.preventDefault();
            artifact.mutate(new FormData(e.currentTarget));
          }}
        >
          <input
            name="name"
            placeholder="Артефакт"
            aria-label="Артефакт"
            required
            pattern=".*\S.*"
            maxLength={200}
            disabled={artifact.isPending}
          />
          <input
            name="url"
            type="url"
            placeholder="Ссылка"
            aria-label="Ссылка"
            required
            pattern="https?://.+"
            maxLength={2083}
            disabled={artifact.isPending}
          />
          <button className={shared.createButton} disabled={artifact.isPending}>
            Добавить
          </button>
        </form>
        {artifact.error && <p role="alert">{artifact.error.message}</p>}
      </div>
    </div>
  );
}
