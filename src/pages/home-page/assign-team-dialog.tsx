import { useEffect, useRef, useState } from "react";
import type { Project } from "../../data/projects";
import type { Team } from "../../data/teams";
import styles from "./home-page.module.css";

type Props = {
  projects: Project[];
  teams: Team[];
  onSave: (project: Project) => void;
  onClose: () => void;
};

export function AssignTeamDialog({ projects, teams, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [teamId, setTeamId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [artifacts, setArtifacts] = useState<{ name: string; url: string }[]>(
    [],
  );
  const team = teams.find((item) => item.slug === teamId);
  const project = projects.find((item) => item.slug === projectId);
  const existing = project?.artifactsByTeam?.[teamId] ?? [];

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!team || !project) return;
    const active = project.teamsByPeriod.find((item) => item.active);
    const currentTeams = [...new Set([...project.currentTeams, team.name])];
    const teamsByPeriod = active
      ? project.teamsByPeriod.map((item) =>
          item === active
            ? { ...item, teams: [...new Set([...item.teams, team.name])] }
            : item,
        )
      : [
          { period: "Осень 2026", active: true, teams: [team.name] },
          ...project.teamsByPeriod,
        ];
    onSave({
      ...project,
      currentTeams,
      teamsByPeriod,
      teamsCount:
        project.teamsCount + currentTeams.length - project.currentTeams.length,
      artifactsByTeam: {
        ...project.artifactsByTeam,
        [teamId]: [...existing, ...artifacts],
      },
    });
  }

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
      <form id="assign-form" onSubmit={save}>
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
            {teams
              .filter((item) => item.active)
              .map((item) => (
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
      </form>
      Артефакты
      <div className={styles.artifacts}>
        <div>Артефакт / Ссылка</div>
        {[...existing, ...artifacts].map((item, index) => (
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
      <button className={styles.primaryButton} form="assign-form" type="submit">
        Сохранить
      </button>
    </dialog>
  );
}
