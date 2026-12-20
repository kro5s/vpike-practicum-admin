import { useEffect, useRef, useState } from "react";
import { api, useMe, useSave, useList } from "../../data/api";
import { localKey } from "../../data/local";
import { dateKey } from "../../data/date";
import type { Project } from "../../data/projects";
import type { Team } from "../../data/teams";
import styles from "./home-page.module.css";

type Props = {
  projects: Project[];
  teams: Team[];
  onSave: () => void;
  onClose: () => void;
};

export function AssignTeamDialog({ projects, teams, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [teamId, setTeamId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [artifacts, setArtifacts] = useState<{ name: string; url: string }[]>(
    [],
  );
  const user = useMe();
  const periods = useList<string>("/lookups/periods");
  const save = useSave(async (data: FormData) => {
    const row = await api<{ id: number }>("/project-teams", "POST", {
      project_id: Number(projectId),
      team_id: Number(teamId),
      period_name: String(data.get("period")).trim(),
      starts_on: data.get("start"),
      ends_on: data.get("end") || null,
    });
    if (artifacts.length)
      localStorage.setItem(
        localKey(user.id, "artifacts", row.id),
        JSON.stringify(artifacts),
      );
  }, onSave);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.assign}
      aria-labelledby="assign-title"
      onCancel={onClose}
    >
      <div className={styles.assignHeading}>
        <h2 id="assign-title">Добавить команду в проект</h2>
        <button className={styles.reset} type="button" onClick={onClose}>
          Закрыть
        </button>
      </div>
      <form
        id="assign-form"
        onSubmit={(e) => {
          e.preventDefault();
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
                {item.name}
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
            {projects
              .filter((item) => item.active)
              .map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Период
          <input name="period" list="periods" required maxLength={100} />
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
            defaultValue={dateKey(new Date())}
            required
          />
        </label>
        <label>
          Окончание
          <input type="date" name="end" />
        </label>
      </form>
      {save.error && <p role="alert">{save.error.message}</p>}Артефакты (только
      в этом браузере)
      <div className={styles.artifacts}>
        <div>Артефакт / Ссылка</div>
        {artifacts.map((item, index) => (
          <div key={index}>
            <a href={item.url} target="_blank" rel="noreferrer">
              {item.name}
            </a>
            <div>{item.url}</div>
          </div>
        ))}
      </div>
      <form
        className={styles.addArtifact}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setArtifacts([
            ...artifacts,
            {
              name: String(data.get("name")).trim(),
              url: String(data.get("url")),
            },
          ]);
          event.currentTarget.reset();
        }}
      >
        <input
          name="name"
          aria-label="Артефакт"
          placeholder="Артефакт"
          required
          pattern=".*\S.*"
        />
        <input
          type="url"
          name="url"
          aria-label="Ссылка"
          placeholder="Ссылка"
          required
          pattern="https?://.+"
        />
        <button className={styles.primaryButton} type="submit">
          Добавить
        </button>
      </form>
      <button
        className={styles.primaryButton}
        disabled={save.isPending}
        form="assign-form"
        type="submit"
      >
        Сохранить
      </button>
    </dialog>
  );
}
