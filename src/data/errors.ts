const fields: Record<string, string> = {
  title: "Название",
  name: "Название",
  location: "Место проведения",
  email: "Электронная почта",
  password: "Пароль",
  new_password: "Новый пароль",
  current_password: "Текущий пароль",
  full_name: "ФИО",
  first_name: "Имя",
  last_name: "Фамилия",
  middle_name: "Отчество",
  study_group: "Группа",
  university_id: "Вуз",
  team_id: "Команда",
  project_id: "Проект",
  project_team_id: "Назначение",
  period_name: "Период",
  starts_on: "Начало периода",
  ends_on: "Окончание периода",
  joined_on: "Дата вступления",
  left_on: "Дата выхода",
  starts_at: "Начало встречи",
  ends_at: "Окончание встречи",
  description: "Описание",
  expected_result: "Ожидаемый результат",
  curator_ids: "Кураторы",
  members: "Состав команды",
  new_members: "Новые участники",
  member_updates: "Изменения состава",
  role: "Роль",
  student_id: "Студент",
  attendance: "Посещаемость",
  minutes: "Протокол",
  tasks: "Задачи",
  url: "Ссылка",
  artifacts: "Артефакты",
  score: "Оценка",
  comment: "Комментарий",
};

type Issue = {
  loc?: (number | string)[];
  msg?: string;
  type?: string;
  ctx?: { max_length?: number; min_length?: number };
};

function validationMessage({ loc = [], msg = "", type, ctx }: Issue) {
  const key = [...loc]
    .reverse()
    .find((k) => typeof k === "string" && Object.hasOwn(fields, k));
  const field = fields[String(key)] ?? "Данные формы";
  if (/ends_on.*starts_on|окончания назначения.*предшествовать/iu.test(msg))
    return "Окончание периода не может быть раньше начала.";
  if (/ends_at.*starts_at/.test(msg))
    return "Окончание встречи должно быть позже начала.";
  if (/left_on.*joined_on/.test(msg))
    return "Дата выхода не может быть раньше вступления.";
  if (/first_name|last_name|full_name/.test(msg))
    return "Укажите имя и фамилию. ФИО с пробелами должно занимать до 200 символов.";
  if (/curator/.test(msg))
    return "Выберите действующих кураторов без повторов.";
  if (/assignment|project_team_id/.test(msg))
    return "Выберите назначение команды на дату встречи.";
  if (key === "email") return "Проверьте адрес электронной почты.";
  if (key === "url" || /URL/i.test(msg))
    return "Введите полную ссылку, начинающуюся с http:// или https://.";
  if (key === "score")
    return "Введите целую оценку от 0 до 100 или оставьте поле пустым.";
  if (type === "string_too_long" && ctx?.max_length)
    return field + " — максимум " + ctx.max_length + " символов.";
  if (type === "string_too_short" && ctx?.min_length && ctx.min_length > 1)
    return field + " — минимум " + ctx.min_length + " символов.";
  if (type === "missing" || type === "string_too_short")
    return field + " — заполните поле.";
  if (type === "too_long" && ctx?.max_length)
    return field + " — максимум " + ctx.max_length + " записей.";
  if (/[а-яё]/i.test(msg)) return msg.replace(/^Value error, /, "");
  return "Проверьте поле «" + field + "».";
}

export function apiError(path: string, status: number, detail: unknown) {
  if (path.endsWith("/ktalk-room") && status >= 500)
    return status === 503
      ? "Контур.Толк не настроен. Обратитесь к администратору или укажите ссылку в месте проведения."
      : "Не удалось создать комнату Контур.Толка. Повторите попытку позже.";
  if (status >= 500)
    return "Сервис временно недоступен. Повторите попытку позже.";
  if (status === 403) return "Недостаточно прав для этого действия.";
  if (status === 404) return "Запись не найдена. Возможно, её уже удалили.";
  if (status === 409) {
    if (
      typeof detail === "string" &&
      /[а-яё]/i.test(detail) &&
      /протокол|оценк|истори/iu.test(detail)
    )
      return detail;
    if (path.startsWith("/auth/"))
      return "Эта почта уже зарегистрирована. Укажите другой адрес.";
    if (path.startsWith("/students"))
      return "Такой студент уже есть. Проверьте совпадения перед сохранением.";
    if (path === "/universities")
      return "Такой вуз уже есть. Выберите его в списке.";
    if (path.startsWith("/meetings/"))
      return "Встреча уже изменена. Скопируйте свой текст и откройте встречу заново.";
    if (path.includes("/members/"))
      return "Участие уже началось. Обновите состав и укажите дату выхода.";
    if (path.startsWith("/teams"))
      return "Проверьте состав. Сроки участия одного студента в команде не должны пересекаться, включая день выхода.";
    if (path.endsWith("/artifacts")) return "Такая ссылка уже добавлена.";
    if (path.startsWith("/project-teams"))
      return "Эта команда уже назначена на проект в указанные даты. Выберите другой период без пересечения.";
    return "Такая запись уже существует. Проверьте введённые данные.";
  }
  if (status === 422) {
    if (Array.isArray(detail) && detail.length)
      return [...new Set(detail.map(validationMessage))].join(" ");
    if (typeof detail === "string") return validationMessage({ msg: detail });
    return "Проверьте обязательные поля и даты.";
  }
  return "Не удалось выполнить запрос. Повторите попытку.";
}
