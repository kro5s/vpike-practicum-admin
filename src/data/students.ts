export type Student = {
  id: number;
  name: string;
  university: string;
  group: string;
  team: string;
  role: string;
  terms: string[];
};

export const initialStudents: Student[] = [
  {
    id: 1,
    name: "Абрамова Виктория Сергеевна",
    university: "УрГЭУ",
    group: "ПИ-23-1",
    team: "DataPulse",
    role: "Дизайнер",
    terms: ["Осень 2026", "Осень 2025", "Весна 2025"],
  },
  {
    id: 2,
    name: "Ахмедова Лейла Руслановна",
    university: "НИУ ВШЭ",
    group: "БПИ-231",
    team: "Архитекторы Будущего",
    role: "Тимлид",
    terms: ["Осень 2026", "Весна 2026"],
  },
  {
    id: 3,
    name: "Белов Кирилл Андреевич",
    university: "УРФУ",
    group: "РИ-220932",
    team: "CloudNine",
    role: "Backend",
    terms: ["Осень 2026", "Весна 2026"],
  },
  {
    id: 4,
    name: "Белова Ирина Сергеевна",
    university: "УРФУ",
    group: "РИ-320931",
    team: "GreenWave",
    role: "Аналитик",
    terms: ["Осень 2026"],
  },
  {
    id: 5,
    name: "Блинов Ярослав Евгеньевич",
    university: "НИУ ВШЭ",
    group: "БПИ-235",
    team: "DataPulse",
    role: "Frontend",
    terms: ["Осень 2026"],
  },
  {
    id: 6,
    name: "Васильев Илья Николаевич",
    university: "НИУ ВШЭ",
    group: "БПИ-232",
    team: "DataPulse",
    role: "Аналитик",
    terms: ["Осень 2026", "Весна 2026", "Осень 2025", "Весна 2025"],
  },
  {
    id: 7,
    name: "Волкова Елизавета Артёмовна",
    university: "УРФУ",
    group: "РИ-430913",
    team: "Swift Crew",
    role: "Backend",
    terms: ["Осень 2025"],
  },
  {
    id: 8,
    name: "Григорьев Матвей Олегович",
    university: "НИУ ВШЭ",
    group: "БПИ-237",
    team: "CloudNine",
    role: "Тимлид",
    terms: ["Весна 2024"],
  },
];

const STUDENTS_STORAGE_KEY = "vpike_students";

export function readStudents(): Student[] {
  const saved = localStorage.getItem(STUDENTS_STORAGE_KEY);
  if (!saved) return initialStudents;
  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : initialStudents;
  } catch {
    return initialStudents;
  }
}

export function saveStudent(student: Student) {
  const current = readStudents();
  const next = current.some(({ id }) => id === student.id)
    ? current.map((item) => (item.id === student.id ? student : item))
    : [...current, student];
  localStorage.setItem(STUDENTS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function studentRole(role: string) {
  return role === "Backend" || role === "Frontend"
    ? `${role}-разработчик`
    : role;
}
