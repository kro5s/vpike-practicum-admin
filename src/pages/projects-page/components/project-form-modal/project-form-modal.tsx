import { FormDialog } from "./form-dialog";
import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import { readProjects, type Project } from "../../../../data/projects";
import styles from "./project-form-modal.module.css";

export type ProjectDraft = Pick<
  Project,
  "name" | "description" | "expectedResult" | "curators" | "active"
>;

type Props = {
  project?: Project;
  onClose: () => void;
  onSave: (draft: ProjectDraft) => void;
};

function parseCurators(value: string) {
  return [
    ...new Set(
      value
        .split(/[,;\n]/)
        .map((name) => name.trim())
        .filter(Boolean),
    ),
  ];
}

export function ProjectFormModal({ project, onClose, onSave }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [curators] = useState(() =>
    [...new Set(readProjects().flatMap((p) => p.curators))].sort((a, b) =>
      a.localeCompare(b, "ru"),
    ),
  );

  const form = useForm({
    defaultValues: {
      name: project?.name ?? "",
      description: project?.description ?? "",
      expectedResult: project?.expectedResult ?? "",
      curators: project?.curators.join("; ") ?? "",
      active: project?.active ?? true,
    },
    onSubmit: ({ value }) =>
      onSave({
        name: value.name.trim(),
        description: value.description.trim(),
        expectedResult: value.expectedResult.trim(),
        curators: parseCurators(value.curators),
        active: value.active,
      }),
  });

  return (
    <FormDialog
      title={project ? "Редактировать проект" : "Новый проект"}
      submit={project ? "Сохранить" : "Создать"}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="name">
        {(field) => (
          <label>
            Название
            <input
              required
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              placeholder="Введите название проекта"
            />
          </label>
        )}
      </form.Field>
      <form.Field name="description">
        {(field) => (
          <label>
            Описание
            <textarea
              required
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              placeholder="Введите описание проекта"
            />
          </label>
        )}
      </form.Field>
      <form.Field name="expectedResult">
        {(field) => (
          <label>
            Ожидаемый результат
            <textarea
              required
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              placeholder="Введите ожидаемый результат"
            />
          </label>
        )}
      </form.Field>
      <form.Field name="active">
        {(field) => (
          <label>
            Статус
            <select
              name={field.name}
              value={field.state.value ? "active" : "completed"}
              onBlur={field.handleBlur}
              onChange={(event) =>
                field.handleChange(event.target.value === "active")
              }
            >
              <option value="active">Активный</option>
              <option value="completed">Завершен</option>
            </select>
          </label>
        )}
      </form.Field>
      <form.Field name="curators">
        {(field) => (
          <div className={styles.picker}>
            <label htmlFor="project-curators">Кураторы</label>
            <textarea
              id="project-curators"
              className={styles.curators}
              rows={1}
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              placeholder="ФИО, разделяя запятыми"
            />
            <button
              type="button"
              className={styles.toggle}
              aria-label="Выбрать кураторов"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            />
            {expanded && (
              <div className={styles.options}>
                {curators.map((name) => {
                  const selected = parseCurators(field.state.value);
                  return (
                    <label key={name}>
                      <input
                        type="checkbox"
                        checked={selected.includes(name)}
                        onChange={(e) =>
                          field.handleChange(
                            (e.target.checked
                              ? [...selected, name]
                              : selected.filter((item) => item !== name)
                            ).join("; "),
                          )
                        }
                      />
                      {name}
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </form.Field>
    </FormDialog>
  );
}
