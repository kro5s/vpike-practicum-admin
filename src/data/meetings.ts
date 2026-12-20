export type MeetingStatus =
  "completed" | "inProgress" | "scheduled" | "canceled";

export type MeetingTask = { title: string; owner: string; done?: boolean };

export const statusLabels: Record<MeetingStatus, string> = {
  completed: "Проведена",
  inProgress: "Встреча началась",
  scheduled: "Запланирована",
  canceled: "Отменена",
};

export type Meeting = {
  id: string;
  date: string;
  start: string;
  end: string;
  teamSlug: string;
  team: string;
  university: string;
  projectSlug: string;
  project: string;
  curators: string[];
  status: MeetingStatus;
  mine: boolean;
  location: string;
  previousTasks: MeetingTask[];
  tasks?: MeetingTask[];
  description?: string;
  minutes?: string;
  attendance?: Record<string, boolean>;
  repeatDays?: number;
  students: { name: string; role: string }[];
};

const review: Meeting = {
  id: "datapulse-review",
  date: "2026-10-12",
  start: "11:00",
  end: "12:00",
  teamSlug: "datapulse",
  team: "DataPulse",
  university: "НИУ ВШЭ",
  projectSlug: "voice-assistant",
  project: "Голосовой помощник для колл-центра",
  curators: ["Александровская Елена Петровна", "Семенов Антон Александрович"],
  status: "completed",
  mine: true,
  location: "https://alfabank.ktalk.ru/project123",
  previousTasks: [
    {
      title: "Настроить репозиторий",
      owner: "Белов К. А. — Backend-разработчик",
    },
    {
      title: "Получить доступ к песочнице данных",
      owner: "Александровская Е. П. — Куратор",
    },
  ],
  students: [
    { name: "Иванов Алексей Сергеевич", role: "Тимлид" },
    { name: "Белов Кирилл Андреевич", role: "Backend-разработчик" },
    { name: "Ахмедова Лейла Руслановна", role: "Аналитик" },
    { name: "Григорьев Матвей Олегович", role: "Frontend-разработчик" },
  ],
};

export const meetings: Meeting[] = [
  {
    ...review,
    description:
      "Скорректировать техническое задание и согласовать доступ к данным",
    minutes: "Скорректировали техническое задание.",
    tasks: [
      {
        title: "Согласовать с ИБ выгрузку дополнительных данных",
        owner: "Александровская Е. П. — Куратор",
      },
    ],
    attendance: Object.fromEntries(
      [...review.curators, ...review.students.map(({ name }) => name)].map(
        (name, index) => [name, index !== 0],
      ),
    ),
  },
  {
    ...review,
    id: "datapulse-planning",
    date: "2026-11-08",
    start: "16:00",
    end: "17:00",
    status: "scheduled",
  },
  {
    id: "architects-kickoff",
    date: "2026-10-12",
    start: "12:30",
    end: "13:30",
    teamSlug: "architects",
    team: "Архитекторы Будущего",
    university: "УрГЭУ",
    projectSlug: "student-finance",
    project: "Финансовый ассистент для студентов",
    curators: ["Семенов Антон Александрович"],
    status: "inProgress",
    mine: true,
    location: "https://alfabank.ktalk.ru/project123",
    previousTasks: [],
    students: [],
  },
  {
    id: "cloudnine-planning",
    date: "2026-10-14",
    start: "11:00",
    end: "12:00",
    teamSlug: "cloudnine",
    team: "CloudNine",
    university: "УрФУ",
    projectSlug: "university-workflow",
    project:
      "Веб-приложение для автоматизации учета работы с ВУЗами в рамках проектной деятельности",
    curators: ["Семенов Антон Александрович", "Лебедев Игорь Николаевич"],
    status: "scheduled",
    mine: false,
    location: "https://alfabank.ktalk.ru/project123",
    previousTasks: [],
    students: [],
  },
  {
    id: "greenwave-planning",
    date: "2026-10-15",
    start: "12:00",
    end: "13:00",
    teamSlug: "greenwave",
    team: "GreenWave",
    university: "УрГЭУ",
    projectSlug: "office-ar-game",
    project: "Офисная AR-игра для повышения вовлечённости сотрудников",
    curators: ["Семенов Антон Александрович"],
    status: "scheduled",
    mine: false,
    location: "https://alfabank.ktalk.ru/project123",
    previousTasks: [],
    students: [],
  },
  {
    id: "swift-crew-planning",
    date: "2026-10-15",
    start: "14:00",
    end: "15:00",
    teamSlug: "swift-crew",
    team: "Swift Crew",
    university: "УрФУ",
    projectSlug: "contract-matching",
    project:
      "Оптимизация системы автоматической привязки операций клиентов к договорам",
    curators: ["Семенов Антон Александрович", "Александровская Елена Петровна"],
    status: "scheduled",
    mine: false,
    location: "https://alfabank.ktalk.ru/project123",
    previousTasks: [],
    students: [],
  },
];

const storageKey = "vpike_meetings";

export function readMeetings(): Meeting[] {
  const stored = localStorage.getItem(storageKey);
  if (!stored) return meetings;
  try {
    const list = JSON.parse(stored);
    return Array.isArray(list) ? list : meetings;
  } catch {
    return meetings;
  }
}

export function saveMeeting(meeting: Meeting) {
  const next = readMeetings().filter((item) => item.id !== meeting.id);
  next.push(meeting);
  next.sort(
    (a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start),
  );
  localStorage.setItem(storageKey, JSON.stringify(next));
  return next;
}

export function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

// Materialize recurring slots only for the dates currently visible in the calendar.
export function meetingsOn(list: Meeting[], date: string) {
  return list
    .flatMap((meeting) => {
      if (date === meeting.date) return [meeting];
      if (!meeting.repeatDays || date < meeting.date) return [];
      const days = (Date.parse(date) - Date.parse(meeting.date)) / 86_400_000;
      const id = `${meeting.id}~${date}`;
      if (days % meeting.repeatDays || list.some((item) => item.id === id))
        return [];
      return [
        {
          ...meeting,
          id,
          date,
          repeatDays: undefined,
          status: "scheduled" as const,
          attendance: undefined,
          minutes: undefined,
          tasks: undefined,
        },
      ];
    })
    .sort((a, b) => a.start.localeCompare(b.start));
}
