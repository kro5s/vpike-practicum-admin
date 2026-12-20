export type Project = {
  slug: string;
  name: string;
  description: string;
  expectedResult: string;
  curators: string[];
  currentTeams: string[];
  teamsByPeriod: ProjectTeamPeriod[];
  teamsCount: number;
  active: boolean;
  mine: boolean;
  artifactsByTeam?: Record<string, { name: string; url: string }[]>;
};

export type ProjectTeamPeriod = {
  period: string;
  active: boolean;
  teams: string[];
};

export const projects: Project[] = [
  {
    slug: "voice-assistant",
    name: "Голосовой помощник для колл-центра",
    description:
      "Разработка и тестирование прототипа голосового робота для автоматизации клиентской поддержки. Система будет имитировать работу оператора первой линии: принимать звонки, консультировать по базовым вопросам и переводить на специалиста при необходимости.",
    expectedResult: "Прототип модели голосового помощника для колл-центра",
    curators: ["Александровская Елена Петровна", "Семенов Антон Александрович"],
    currentTeams: ["GreenWave", "DataPulse"],
    teamsByPeriod: [
      {
        period: "Осень 2026",
        active: true,
        teams: ["DataPulse", "Swift Crew"],
      },
      { period: "Весна 2026", active: false, teams: ["DataPulse"] },
    ],
    teamsCount: 2,
    active: true,
    mine: true,
  },
  {
    slug: "student-finance",
    name: "Финансовый ассистент для студентов",
    description:
      "Разработка сервиса, который помогает студентам планировать личный бюджет и контролировать расходы.",
    expectedResult: "Веб-приложение для планирования личных финансов",
    curators: ["Семенов Антон Александрович"],
    currentTeams: ["Архитекторы Будущего"],
    teamsByPeriod: [
      { period: "Осень 2026", active: true, teams: ["Архитекторы Будущего"] },
    ],
    teamsCount: 3,
    active: true,
    mine: true,
  },
  {
    slug: "university-workflow",
    name: "Веб-приложение для автоматизации учета работы с ВУЗами в рамках проектной деятельности",
    description:
      "Создание веб-приложения для координации работы с университетами и сопровождения проектной деятельности.",
    expectedResult: "Веб-приложение для учета и автоматизации процессов",
    curators: [
      "Васильева Елена Александровна",
      "Михайлова Ольга Владимировна",
      "Лебедев Игорь Николаевич",
    ],
    currentTeams: ["CloudNine"],
    teamsByPeriod: [
      { period: "Осень 2026", active: true, teams: ["CloudNine"] },
    ],
    teamsCount: 1,
    active: true,
    mine: false,
  },
  {
    slug: "office-ar-game",
    name: "Офисная AR-игра для повышения вовлечённости сотрудников",
    description:
      "Разработка AR-игры для знакомства сотрудников с офисом и внутренними процессами компании.",
    expectedResult: "Интерактивный прототип мобильной AR-игры",
    curators: ["Александровская Елена Петровна"],
    currentTeams: ["GreenWave", "Swift Crew"],
    teamsByPeriod: [
      {
        period: "Осень 2026",
        active: true,
        teams: ["GreenWave", "Swift Crew"],
      },
    ],
    teamsCount: 4,
    active: true,
    mine: false,
  },
  {
    slug: "contract-matching",
    name: "Оптимизация системы автоматической привязки операций клиентов к договорам",
    description:
      "Исследование и улучшение алгоритмов сопоставления операций клиентов с договорами.",
    expectedResult: "Улучшенная модель автоматической привязки операций",
    curators: ["Лебедев Игорь Николаевич", "Александровская Елена Петровна"],
    currentTeams: [],
    teamsByPeriod: [
      { period: "Весна 2026", active: false, teams: ["Swift Crew"] },
    ],
    teamsCount: 3,
    active: false,
    mine: false,
  },
  {
    slug: "voice-assistant-archive",
    name: "Голосовой помощник для колл-центра",
    description:
      "Завершённый проект по разработке прототипа голосового робота.",
    expectedResult: "Прототип модели голосового помощника для колл-центра",
    curators: ["Александровская Елена Петровна", "Семенов Антон Александрович"],
    currentTeams: [],
    teamsByPeriod: [
      { period: "Весна 2026", active: false, teams: ["DataPulse"] },
    ],
    teamsCount: 4,
    active: false,
    mine: true,
  },
];

const PROJECTS_STORAGE_KEY = "vpike_projects";

export function readProjects(): Project[] {
  const storedProjects = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
  if (!storedProjects) return projects;

  try {
    const stored = JSON.parse(storedProjects) as Array<
      Partial<Project> & { slug: string; currentTeam?: string }
    >;
    return stored.map((item) => {
      const defaults = projects.find((project) => project.slug === item.slug);
      return {
        ...defaults,
        ...item,
        currentTeams:
          item.currentTeams ??
          (item.currentTeam
            ? [item.currentTeam]
            : (defaults?.currentTeams ?? [])),
        teamsByPeriod: item.teamsByPeriod ?? defaults?.teamsByPeriod ?? [],
      } as Project;
    });
  } catch {
    return projects;
  }
}

export function writeProjects(nextProjects: Project[]) {
  window.localStorage.setItem(
    PROJECTS_STORAGE_KEY,
    JSON.stringify(nextProjects),
  );
}
