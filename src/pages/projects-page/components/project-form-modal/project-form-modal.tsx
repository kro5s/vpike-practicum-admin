import { FormBoundary } from "../../../../components/loading";
import { FormDialog } from "./form-dialog";
import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import {
  api,
  useMe,
  useSave,
  useList,
  type Account,
} from "../../../../data/api";
import { Link } from "react-router-dom";
import { type Project } from "../../../../data/projects";
import styles from "./project-form-modal.module.css";

type Props = {
  project?: Project;
  onClose: () => void;
  onSave: () => void;
};

export function ProjectFormModal(props: Props) {
  return (
    <FormBoundary onClose={props.onClose}>
      <LoadedForm {...props} />
    </FormBoundary>
  );
}
function LoadedForm({ project, onClose, onSave }: Props) {
  const [expanded, setExpanded] = useState(false);
  const me = useMe();
  const curators = useList<Account>(
    "/accounts?system_role=curator&is_active=true",
  );
  const save = useSave(
    (payload: object) =>
      api(
        project ? "/projects/" + project.slug : "/projects",
        project ? "PATCH" : "POST",
        payload,
      ),
    onSave,
  );
  const form = useForm({
    defaultValues: {
      name: project?.name ?? "",
      description: project?.description ?? "",
      expectedResult: project?.expectedResult ?? "",
      curators: project?.curatorIds ?? [],
      status: project?.status ?? "active",
    },
    onSubmit: ({ value }) =>
      save.mutate({
        title: value.name.trim(),
        description: value.description.trim(),
        expected_result: value.expectedResult.trim(),
        status: value.status,
        curator_ids: value.curators,
      }),
  });

  return (
    <FormDialog
      error={save.error}
      pending={save.isPending}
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
              pattern=".*\S.*"
              maxLength={200}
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
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              placeholder="Введите описание проекта"
              maxLength={20000}
            />
          </label>
        )}
      </form.Field>
      <form.Field name="expectedResult">
        {(field) => (
          <label>
            Ожидаемый результат
            <textarea
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              placeholder="Введите ожидаемый результат"
              maxLength={20000}
            />
          </label>
        )}
      </form.Field>
      <form.Field name="status">
        {(field) => (
          <label>
            Статус
            <select
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) =>
                field.handleChange(event.target.value as Project["status"])
              }
            >
              <option value="active">Активный</option>
              <option value="continuing">Продолжающийся</option>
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
              readOnly
              onClick={() => setExpanded(true)}
              value={field.state.value
                .map(
                  (id) =>
                    curators.find((c) => c.id === id)?.full_name ??
                    "Недоступный куратор #" + id,
                )
                .join("; ")}
              placeholder="Выберите кураторов"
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
                {!curators.length && (
                  <p>
                    Нет доступных кураторов.{" "}
                    {me.system_role === "admin" ? (
                      <Link to="/register">Создать куратора</Link>
                    ) : (
                      "Обратитесь к администратору."
                    )}{" "}
                    Можно сохранить проект без куратора.
                  </p>
                )}
                {[
                  ...curators,
                  ...field.state.value
                    .filter((id) => !curators.some((c) => c.id === id))
                    .map((id) => ({
                      id,
                      full_name: "Недоступный куратор #" + id,
                      email: "",
                    })),
                ].map(({ id, full_name, email }) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      checked={field.state.value.includes(id)}
                      onChange={(e) =>
                        field.handleChange(
                          e.target.checked
                            ? [...field.state.value, id]
                            : field.state.value.filter((n) => n !== id),
                        )
                      }
                    />
                    {full_name} {email}
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
      </form.Field>
    </FormDialog>
  );
}
