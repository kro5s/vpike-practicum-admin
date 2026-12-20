// Снимки за семестр сохраняют состав команд и посещаемость на момент отчёта.
type TeamReport = {
  name: string;
  university: string;
  students: number;
  attended: number;
  meetings: number;
  active: boolean;
};

type ProjectReport = {
  name: string;
  teams: TeamReport[];
};

export type CuratorReport = {
  id: string;
  name: string;
  projects: ProjectReport[];
};

const voice = "Голосовой помощник для колл-центра";
const workflow =
  "Веб-приложение для автоматизации учета работы с ВУЗами в рамках проектной деятельности";
const contracts =
  "Оптимизация системы автоматической привязки операций клиентов к договорам";
const crm =
  "Автоматизация формирования внутренней отчётности на основе данных CRM";

const dataPulse = { name: "DataPulse", university: "НИУ ВШЭ", students: 4 };
const logicLab = { name: "LogicLab", university: "УрГЭУ", students: 3 };
const coreDump = { name: "CoreDump", university: "НИУ ВШЭ", students: 3 };
const uralLogic = { name: "Ural Logic", university: "УрФУ", students: 3 };
const cloudNine = { name: "CloudNine", university: "УрФУ", students: 4 };
const greenWave = { name: "GreenWave", university: "УрГЭУ", students: 5 };
const architects = {
  name: "Архитекторы Будущего",
  university: "УрГЭУ",
  students: 5,
};

const autumn: CuratorReport[] = [
  {
    id: "aleksandrovskaya",
    name: "Александровская Елена Петровна",
    projects: [
      {
        name: voice,
        teams: [{ ...dataPulse, active: true, attended: 4, meetings: 5 }],
      },
      {
        name: "Офисная AR-игра для повышения вовлечённости сотрудников",
        teams: [{ ...logicLab, active: true, attended: 4, meetings: 4 }],
      },
      { name: contracts, teams: [] },
    ],
  },
  {
    id: "vasilyeva",
    name: "Васильева Елена Александровна",
    projects: [
      {
        name: workflow,
        teams: [
          { ...cloudNine, active: true, attended: 4, meetings: 4 },
          { ...greenWave, active: true, attended: 4, meetings: 4 },
          { ...architects, active: true, attended: 3, meetings: 4 },
          { ...dataPulse, active: true, attended: 4, meetings: 4 },
        ],
      },
    ],
  },
  {
    id: "lebedev",
    name: "Лебедев Игорь Николаевич",
    projects: [
      {
        name: workflow,
        teams: [{ ...greenWave, active: true, attended: 3, meetings: 4 }],
      },
      { name: contracts, teams: [] },
    ],
  },
  {
    id: "mikhailova",
    name: "Михайлова Ольга Владимировна",
    projects: [
      {
        name: workflow,
        teams: [
          { ...cloudNine, active: true, attended: 3, meetings: 3 },
          { ...greenWave, active: true, attended: 3, meetings: 3 },
        ],
      },
    ],
  },
  {
    id: "semenov",
    name: "Семенов Антон Александрович",
    projects: [
      {
        name: voice,
        teams: [
          { ...dataPulse, active: true, attended: 2, meetings: 3 },
          { ...logicLab, active: true, attended: 2, meetings: 2 },
        ],
      },
      {
        name: crm,
        teams: [
          { ...coreDump, active: true, attended: 1, meetings: 2 },
          { ...uralLogic, active: true, attended: 2, meetings: 3 },
        ],
      },
    ],
  },
];

const spring: CuratorReport[] = [
  {
    id: "aleksandrovskaya",
    name: "Александровская Елена Петровна",
    projects: [
      {
        name: voice,
        teams: [{ ...dataPulse, active: false, attended: 5, meetings: 6 }],
      },
    ],
  },
  {
    id: "semenov",
    name: "Семенов Антон Александрович",
    projects: [
      {
        name: "Финансовый ассистент для студентов",
        teams: [{ ...architects, active: false, attended: 6, meetings: 7 }],
      },
    ],
  },
];

export const periods = [
  { name: "Осень 2026", reports: autumn },
  { name: "Весна 2026", reports: spring },
];

export function totals({ projects }: CuratorReport) {
  const teams = projects.flatMap((project) => project.teams);
  const sum = (metric: "students" | "attended" | "meetings") =>
    teams.reduce((count, team) => count + team[metric], 0);
  return {
    teams: teams.length,
    students: sum("students"),
    attendance: `${sum("attended")}/${sum("meetings")}`,
  };
}
