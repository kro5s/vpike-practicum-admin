import { readStudents } from "./students";
import { readTeams } from "./teams";
import { readProjects } from "./projects";

export const categories = {
  students: "Студенты",
  teams: "Команды",
  projects: "Проекты",
};

export type Category = keyof typeof categories;
export const categoryIds = Object.keys(categories) as Category[];

export function searchDirectory(query: string) {
  const normalized = query.trim().toLocaleLowerCase("ru");
  if (normalized.length < 2) return { students: [], teams: [], projects: [] };
  const matches = (...fields: string[]) =>
    fields.join(" ").toLocaleLowerCase("ru").includes(normalized);
  return {
    students: readStudents().filter((s) =>
      matches(s.name, s.university, s.group, s.team, s.role),
    ),
    teams: readTeams().filter((t) => matches(t.name, t.university, t.project)),
    projects: readProjects().filter((p) =>
      matches(p.name, p.description, ...p.curators),
    ),
  };
}

export function descriptionExcerpt(description: string, query: string) {
  const index = description
    .toLocaleLowerCase("ru")
    .indexOf(query.trim().toLocaleLowerCase("ru"));
  return index > 40 ? "…" + description.slice(index - 20) : description;
}
