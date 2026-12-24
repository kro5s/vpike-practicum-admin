import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FormBoundary } from "../../components/loading";
import { api, useResource, useSave } from "../../data/api";
import {
  useAssignments,
  useProjects,
  type Assignment,
} from "../../data/projects";
import { useTeams } from "../../data/teams";
import { workPath, type Work } from "../../data/work";
import { ArtifactFields, type DraftArtifact } from "./assign-team-dialog";
import styles from "./home-page.module.css";

type Props = { assignment: Assignment; onClose: () => void };

export function EditAssignmentDialog({ assignment, onClose }: Props) {
  const [selected, setSelected] = useState(assignment);
  return (
    <FormBoundary onClose={onClose}>
      <Editor
        key={selected.id}
        assignment={selected}
        onClose={onClose}
        onSelect={setSelected}
      />
    </FormBoundary>
  );
}

function Editor({
  assignment,
  onClose,
  onSelect,
}: Props & { onSelect: (item: Assignment) => void }) {
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const artifactForm = useRef<HTMLFormElement>(null);
  const { artifacts } = useResource<Work>(workPath(assignment.id));
  const assignments = useAssignments();
  const teams = useTeams();
  const projects = useProjects();
  const [initial] = useState(artifacts);
  const [items, setItems] = useState<DraftArtifact[]>(initial);
  const options = assignments.filter((a) => a.team_id === assignment.team_id);
  const added = items.filter((a) => a.id == null);
  const removed = initial
    .filter((a) => !items.some((item) => item.id === a.id))
    .map((a) => a.id);
  function hasInput() {
    const data = new FormData(artifactForm.current!);
    return !!(data.get("name") || data.get("url"));
  }
  function canLeave() {
    return (
      !(added.length || removed.length || hasInput()) ||
      confirm("Отменить несохранённые изменения артефактов?")
    );
  }
  function select(item?: Assignment) {
    if (item && canLeave()) onSelect(item);
  }
  const save = useSave(
    async () => {
      if (hasInput())
        throw new Error("Нажмите «Добавить» или очистите поля артефакта.");
      if (added.length || removed.length)
        await api(`/project-teams/${assignment.id}/artifacts`, "PATCH", {
          add: added,
          remove_ids: removed,
        });
    },
    () => {
      onClose();
      navigate(`/teams/${assignment.team_id}?assignment=${assignment.id}`, {
        replace: true,
      });
    },
  );
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  function close() {
    if (!save.isPending && canLeave()) onClose();
  }
  return (
    <dialog
      ref={dialog}
      className={styles.assign}
      aria-labelledby="edit-assignment-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div data-dialog-body className={styles.assignBody}>
        <div className={styles.assignHeading}>
          <h2 id="edit-assignment-title">Редактировать</h2>
          <button
            type="button"
            className={styles.reset}
            onClick={close}
            disabled={save.isPending}
          >
            Закрыть
          </button>
        </div>
        <label>
          Команда
          <select
            disabled={save.isPending}
            value={assignment.team_id}
            onChange={(event) => {
              const matches = assignments.filter(
                (a) => a.team_id === Number(event.target.value),
              );
              select(
                matches.find(
                  (a) =>
                    a.project_id === assignment.project_id &&
                    a.period_name === assignment.period_name,
                ) ??
                  matches.find((a) => a.project_id === assignment.project_id) ??
                  matches[0],
              );
            }}
          >
            {teams
              .filter((t) =>
                assignments.some((a) => String(a.team_id) === t.slug),
              )
              .map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Проект
          <select
            disabled={save.isPending}
            value={assignment.id}
            onChange={(event) =>
              select(options.find((a) => a.id === Number(event.target.value)))
            }
          >
            {options.map((a) => (
              <option key={a.id} value={a.id}>
                {projects.find((p) => p.slug === String(a.project_id))?.name ??
                  `Проект №${a.project_id}`}
                {options.some(
                  (other) =>
                    other.id !== a.id && other.project_id === a.project_id,
                ) && ` · ${a.period_name}`}
              </option>
            ))}
          </select>
        </label>
        <ArtifactFields
          artifacts={items}
          setArtifacts={setItems}
          artifactForm={artifactForm}
          pending={save.isPending}
        />
        {save.error && <p role="alert">{save.error.message}</p>}
        <button
          type="button"
          className={styles.primaryButton}
          disabled={save.isPending}
          onClick={() => save.mutate()}
        >
          Сохранить
        </button>
      </div>
    </dialog>
  );
}
