export const roles = [
  "Тимлид",
  "Backend",
  "Frontend",
  "Аналитик",
  "Дизайнер",
  "Тестировщик",
];
export function seed(now) {
  // Match the practicum calendar (UTC+5), including the current week.
  const day = (offset) =>
    new Date(now + 5 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
  const today = day(0);
  const monday = -((new Date(today).getUTCDay() + 6) % 7);
  const universities = [
    "УрФУ",
    "УрГЭУ",
    "НИУ ВШЭ",
    "УрГУПС",
    "МГТУ им. Н. Э. Баумана",
  ].map((name, i) => ({ id: i + 1, name }));
  const accounts = [
    "Семёнов Антон Александрович",
    "Александровская Елена Петровна",
    "Васильев Илья Андреевич",
    "Лебедева Мария Викторовна",
    "Михайлов Олег Сергеевич",
  ].map((full_name, i) => ({
    id: i + 1,
    full_name,
    email: "curator" + (i + 1) + "@example.test",
    system_role: "curator",
    is_active: true,
  }));
  const projects = [
    [
      "Голосовой помощник для колл-центра",
      "Поиск ответа в базе знаний во время разговора с клиентом",
      [1, 2],
    ],
    [
      "Автоматизация формирования ежедневной отчётности на основе данных CRM",
      "Сводка по заявкам и обращениям клиентов",
      [1, 3],
    ],
    [
      "Карта доступности отделений",
      "Поиск ближайшего офиса с нужными услугами",
      [4],
    ],
    [
      "Анализ расходов",
      "Классификация покупок и планирование личного бюджета",
      [2, 5],
    ],
    [
      "Цифровой наставник",
      "Сопровождение новых сотрудников в первые недели работы",
      [3, 4],
    ],
    ["Электронная очередь", "Управление потоком посетителей отделения", [5]],
  ].map(([title, description, curator_ids], i) => ({
    id: i + 1,
    title,
    description,
    curator_ids,
    status: i === 5 ? "completed" : i === 1 ? "continuing" : "active",
    expected_result: "Рабочий прототип, документация и демонстрация заказчику.",
  }));
  const teams = [
    "DataPulse",
    "Спектр",
    "LogicLab",
    "Север",
    "Импульс",
    "Uni Logic",
    "Комета",
    "Горизонт",
    "Каскад",
    "Орбита",
    "Маяк",
    "Пионер",
  ].map((name, i) => ({ id: i + 1, name, university_id: (i % 5) + 1 }));
  const students = [],
    members = [];
  const surnames = [
    "Андреев",
    "Белов",
    "Волков",
    "Григорьев",
    "Денисов",
    "Егоров",
    "Жуков",
    "Зайцев",
    "Иванов",
    "Крылов",
    "Лебедев",
    "Морозов",
    "Никитин",
    "Орлов",
    "Петров",
    "Романов",
    "Смирнов",
    "Фролов",
  ];
  const names = [
    "Алексей Сергеевич",
    "Анна Игоревна",
    "Кирилл Андреевич",
    "Мария Павловна",
    "Матвей Олегович",
    "Полина Максимовна",
  ];
  for (const team of teams)
    names.forEach((name, i) => {
      const id = students.length + 1;
      const [first_name, middle_name] = name.split(" ");
      const last_name =
        surnames[(team.id + i * 5) % surnames.length] + (i % 2 ? "а" : "");
      students.push({
        id,
        first_name,
        middle_name,
        last_name,
        full_name: last_name + " " + name,
        university_id: team.university_id,
        study_group: ["РИ", "ЭК", "ПИ", "ИВТ"][id % 4] + "-" + (101 + team.id),
      });
      members.push({
        id,
        team_id: team.id,
        student_id: id,
        joined_on: day(-240),
        left_on: null,
        role: roles[i],
      });
    });
  const assignments = [...teams, ...teams.slice(0, 4)].map((team, i) => {
    const past = i >= 10;
    return {
      id: i + 1,
      team_id: team.id,
      project_id: past ? 6 : Math.floor(i / 2) + 1,
      period_name: past ? "Прошлый семестр" : "Текущий семестр",
      starts_on: day(past ? -210 : -60),
      ends_on: day(past ? -90 : 65),
      status: past ? "completed" : "active",
      result: past ? "Прототип представлен заказчику." : "",
    };
  });
  const meetings = [],
    work = new Map();
  for (const a of assignments) {
    const roster = members.filter((m) => m.team_id === a.team_id);
    const project = projects[a.project_id - 1];
    work.set(a.id, {
      artifacts: [
        {
          id: a.id * 10,
          name: "Figma",
          url: "https://www.figma.com/design/NJkciYLoZ20qmwjefNP9bV/VPIKe--Copy-?node-id=682-65",
        },
        {
          id: a.id * 10 + 1,
          name: "Доска команды",
          url: `/teams/${a.team_id}?assignment=${a.id}&tab=tasks`,
        },
        {
          id: a.id * 10 + 2,
          name: "Документация",
          url: "https://github.com/wad3s8/practicum-hub/blob/main/README.md",
        },
        {
          id: a.id * 10 + 3,
          name: "Репозиторий Frontend",
          url: "https://github.com/kro5s/vpike-practicum-admin",
        },
        {
          id: a.id * 10 + 4,
          name: "Репозиторий Backend",
          url: "https://github.com/wad3s8/practicum-hub",
        },
      ],
      grades: roster.map((m, i) => ({
        student_id: m.student_id,
        account_id: project.curator_ids[0],
        checkpoint: 1,
        score: 85 + i * 2,
        comment: "Защита пройдена",
      })),
    });
    function add(offset, status, title) {
      const id = meetings.length + 1;
      const time = (h) =>
        new Date(day(offset) + "T" + h + ":00:00+05:00").toISOString();
      const hour = 10 + (a.id % 8);
      const completed = status === "completed";
      meetings.push({
        id,
        team_id: a.team_id,
        project_team_id: a.id,
        status,
        title,
        version: 1,
        starts_at: time(hour),
        ends_at: time(hour + 1),
        location: "Переговорная " + (200 + a.id),
        description: completed ? "Обсуждение результатов спринта" : "",
        minutes: completed
          ? "Согласовали сценарии демонстрации и план следующего спринта."
          : "",
        ktalk_url: null,
        attendance: completed
          ? [
              ...project.curator_ids.map((account_id) => ({
                account_id,
                present: (id + account_id) % 4 !== 0,
              })),
              ...roster.map((m, i) => ({
                student_id: m.student_id,
                present: i !== 4,
              })),
            ]
          : [],
        tasks: completed
          ? [
              "Обновить документацию проекта",
              "Подготовить прототип к демонстрации",
            ].map((title, i) => ({
              title,
              id: id * 10 + i,
              meeting_id: id,
              student_id: roster[i].student_id,
              done: !i,
            }))
          : [],
      });
    }
    if (a.status === "completed") {
      add(-120, "completed", "Итоговая защита");
      continue;
    }
    add(-12, "completed", "Обзор прототипа");
    add(-7, "completed", "Демонстрация спринта");
    add(
      monday + ((a.id - 1) % 7),
      a.id === 2 ? "inProgress" : a.id === 5 ? "canceled" : "scheduled",
      "Планирование спринта",
    );
    add(7, "scheduled", "Сверка результатов");
  }
  return {
    today,
    accounts,
    universities,
    projects,
    teams,
    students,
    members,
    assignments,
    meetings,
    work,
  };
}
