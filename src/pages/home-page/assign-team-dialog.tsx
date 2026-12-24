import { FormBoundary } from "../../components/loading";
import { useEffect, useRef, useState, type RefObject } from "react";
import { Link } from "react-router-dom";
import { api, useToday, useSave } from "../../data/api";
import { useAssignments, type Project } from "../../data/projects";
import type { Artifact } from "../../data/work";
import type { Team } from "../../data/teams";
import styles from "./home-page.module.css";

type Props = {
  projects: Project[];
  teams: Team[];
  onSave: () => void;
  onClose: () => void;
};

function semesterOptions(today: string, start: string) {
  const years = new Set<number>();
  const nextYear = Number(today.split("-")[0]) + 1;
  for (let year = 2024; year <= nextYear; year++) years.add(year);
  if (start) years.add(Number(start.split("-")[0]));
  return [...years]
    .sort((a, b) => a - b)
    .flatMap((year) => [`Весна ${year}`, `Осень ${year}`]);
}

export function AssignTeamDialog(props: Props) {
  return (
    <FormBoundary onClose={props.onClose}>
      <LoadedForm {...props} />
    </FormBoundary>
  );
}
function LoadedForm({ projects, teams, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [teamId, setTeamId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const artifactForm = useRef<HTMLFormElement>(null);
  const today = useToday();
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState("");
  const assignments = useAssignments();
  const active = projects.filter((p) => p.active);
  const invalid = !!(end && end < start);
  const overlap = assignments.some(
    (a) =>
      a.team_id === Number(teamId) &&
      a.project_id === Number(projectId) &&
      (!a.ends_on || start <= a.ends_on) &&
      (!end || a.starts_on <= end),
  );
  const periods = semesterOptions(today, start);
  const save = useSave(async (data: FormData) => {
    const pending = new FormData(artifactForm.current!);
    if (pending.get("name") || pending.get("url"))
      throw new Error(
        "Нажмите «Добавить», чтобы сохранить введённую ссылку, или очистите поля артефакта.",
      );
    return api("/project-teams", "POST", {
      project_id: Number(projectId),
      team_id: Number(teamId),
      period_name: String(data.get("period")).trim(),
      starts_on: start,
      ends_on: end || null,
      artifacts,
    });
  }, onSave);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.assign}
      aria-labelledby="assign-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!save.isPending) onClose();
      }}
    >
      <div data-dialog-body className={styles.assignBody}>
        <div className={styles.assignHeading}>
          <h2 id="assign-title">Добавить команду в проект</h2>
          <button
            className={styles.reset}
            type="button"
            onClick={onClose}
            disabled={save.isPending}
          >
            Закрыть
          </button>
        </div>
        {!teams.length || !active.length ? (
          <div>
            <p>Для назначения нужны команда и действующий проект.</p>
            {!teams.length && (
              <p>
                <Link to="/teams?create=1">Создать команду</Link>
              </p>
            )}
            {!active.length && (
              <p>
                <Link to="/projects?create=1">Создать проект</Link>
              </p>
            )}
          </div>
        ) : (
          <>
            <form
              id="assign-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!invalid && !overlap && !save.isPending)
                  save.mutate(new FormData(e.currentTarget));
              }}
            >
              <label>
                Команда
                <select
                  required
                  value={teamId}
                  onChange={(event) => setTeamId(event.target.value)}
                >
                  <option value="" disabled>
                    Выберите команду
                  </option>
                  {teams.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name} · №{item.slug}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Проект
                <select
                  required
                  value={projectId}
                  onChange={(event) => setProjectId(event.target.value)}
                >
                  <option value="" disabled>
                    Выберите проект
                  </option>
                  {active.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name} · №{item.slug}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Период
                <input
                  name="period"
                  list="periods"
                  autoComplete="off"
                  placeholder="Выберите или введите период"
                  required
                  pattern=".*\S.*"
                  maxLength={100}
                />
                <datalist id="periods">
                  {periods.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </label>
              <label>
                Начало
                <input
                  type="date"
                  name="start"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  required
                />
              </label>
              <label>
                Окончание
                <input
                  type="date"
                  name="end"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  aria-invalid={invalid}
                />
              </label>
              {invalid ? (
                <p role="alert">
                  Окончание периода не может быть раньше начала.
                </p>
              ) : (
                overlap && (
                  <p role="alert">
                    Даты пересекаются с другим назначением этой команды на
                    проект. Обе границы периода включены.
                  </p>
                )
              )}
            </form>
            <ArtifactFields
              artifacts={artifacts}
              setArtifacts={setArtifacts}
              artifactForm={artifactForm}
              pending={save.isPending}
            />
            {save.error && !invalid && !overlap && (
              <p role="alert">{save.error.message}</p>
            )}
            <button
              className={styles.primaryButton}
              disabled={save.isPending}
              form="assign-form"
              type="submit"
            >
              Сохранить
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}

export type DraftArtifact = Artifact & { id?: number };
export function ArtifactFields({
  artifacts,
  setArtifacts,
  artifactForm,
  pending,
}: {
  artifacts: DraftArtifact[];
  setArtifacts: (items: DraftArtifact[]) => void;
  artifactForm: RefObject<HTMLFormElement | null>;
  pending: boolean;
}) {
  return (
    <>
      Артефакты
      {artifacts.length > 0 && (
        <div className={styles.artifacts}>
          <div>Артефакт / Ссылка</div>
          {artifacts.map((item, index) => (
            <div key={index}>
              <a href={item.url} target="_blank" rel="noreferrer">
                {item.name}
              </a>
              <div title={item.url}>{item.url}</div>
              <button
                type="button"
                disabled={pending}
                className={styles.trash}
                aria-label="Удалить"
                title={`Удалить «${item.name}»`}
                onClick={() =>
                  setArtifacts(artifacts.filter((a) => a !== item))
                }
              />
            </div>
          ))}
        </div>
      )}
      <form
        ref={artifactForm}
        className={styles.addArtifact}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setArtifacts([
            ...artifacts,
            {
              name: String(data.get("name")).trim(),
              url: String(data.get("url")).trim(),
            },
          ]);
          event.currentTarget.reset();
        }}
      >
        <input
          name="name"
          readOnly={pending}
          maxLength={200}
          aria-label="Артефакт"
          placeholder="Артефакт"
          required
          pattern=".*\S.*"
        />
        <input
          type="url"
          name="url"
          readOnly={pending}
          maxLength={2083}
          aria-label="Ссылка"
          placeholder="Ссылка"
          required
          pattern="https?://.+"
        />
        <button
          className={styles.primaryButton}
          type="submit"
          disabled={pending}
        >
          Добавить
        </button>
      </form>
    </>
  );
}
