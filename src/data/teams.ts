import { readStudents } from "./students";
export type Member = {
  name: string;
  group: string;
  role: string;
  practices: string[];
};

export type Team = {
  slug: string;
  name: string;
  university: string;
  members: number;
  roster?: Member[];
  mine?: boolean;
  history?: { projectSlug: string; period: string }[];
  project: string;
  active: boolean;
};

export const teams: Team[] = [
  {
    slug: "datapulse",
    mine: true,
    history: [{ projectSlug: "contract-matching", period: "Осень 2025" }],
    roster: [
      {
        name: "Иванов Алексей Сергеевич",
        group: "БПИ-231",
        role: "Тимлид",
        practices: [
          "Swift Crew · Весна 2025",
          "CloudNine · Осень 2025",
          "Архитекторы Будущего · Весна 2026",
        ],
      },
      {
        name: "Белов Кирилл Андреевич",
        group: "БПИ-233",
        role: "Backend",
        practices: [],
      },
      {
        name: "Ахмедова Лейла Руслановна",
        group: "БПИ-221",
        role: "Аналитик",
        practices: [],
      },
      {
        name: "Григорьев Матвей Олегович",
        group: "БПИ-232",
        role: "Frontend",
        practices: ["CloudNine · Осень 2025"],
      },
    ],
    name: "DataPulse",
    university: "НИУ ВШЭ",
    members: 4,
    project: "Голосовой помощник для колл-центра",
    active: true,
  },
  {
    slug: "architects",
    name: "Архитекторы Будущего",
    university: "УрГЭУ",
    members: 5,
    project: "Финансовый ассистент для студентов",
    active: true,
  },
  {
    slug: "cloudnine",
    name: "CloudNine",
    university: "УрФУ",
    members: 4,
    project:
      "Веб-приложение для автоматизации учета работы с ВУЗами в рамках проектной деятельности",
    active: true,
  },
  {
    slug: "greenwave",
    name: "GreenWave",
    university: "УрГЭУ",
    members: 5,
    project: "Офисная AR-игра для повышения вовлечённости сотрудников",
    active: true,
  },
  {
    slug: "swift-crew",
    name: "Swift Crew",
    university: "УрФУ",
    members: 3,
    project: "—",
    active: false,
  },
];

const TEAMS_STORAGE_KEY = "vpike_teams";

export function readTeams(): Team[] {
  const saved = localStorage.getItem(TEAMS_STORAGE_KEY);
  if (!saved) return teams;
  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : teams;
  } catch {
    return teams;
  }
}

export function saveTeam(team: Team) {
  const current = readTeams();
  const next = current.some(({ slug }) => slug === team.slug)
    ? current.map((item) => (item.slug === team.slug ? team : item))
    : [...current, team];
  localStorage.setItem(TEAMS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function getRoster(team: Team): Member[] {
  return (
    team.roster ??
    readStudents()
      .filter((student) => student.team === team.name)
      .map(({ name, group, role }) => ({ name, group, role, practices: [] }))
  );
}
