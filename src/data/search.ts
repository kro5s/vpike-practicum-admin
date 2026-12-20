import { useQuery } from "@tanstack/react-query";
import { api, collect, type Page } from "./api";
import { studentView, type StudentRead, type StudentRow } from "./students";
import { teamView, type TeamRow } from "./teams";
import type { ProjectRead } from "./projects";
export const categories = {
  students: "Студенты",
  teams: "Команды",
  projects: "Проекты",
};

export type Category = keyof typeof categories;
export const categoryIds = Object.keys(categories) as Category[];

type Search = {
  students: Page<StudentRead>;
  teams: Page<{ id: number; name: string }>;
  projects: Page<ProjectRead>;
};
export function useSuggestions(value: string) {
  const q = value.trim();
  return useQuery({
    queryKey: ["api", "search", q],
    enabled: q.length >= 2,
    queryFn: ({ signal }) =>
      api<Search>(
        "/search?limit=3&q=" + encodeURIComponent(q),
        "GET",
        undefined,
        signal,
      ),
  });
}
export function useDirectory(value: string) {
  const q = value.trim();
  const query = useQuery({
    queryKey: ["api", "directory", q],
    enabled: q.length >= 2,
    queryFn: async ({ signal }) => {
      const suffix = "?q=" + encodeURIComponent(q);
      const [students, teams, projects] = await Promise.all([
        collect<StudentRow>("/pages/students" + suffix, signal),
        collect<TeamRow>("/pages/teams" + suffix, signal),
        collect<ProjectRead>("/pages/projects" + suffix, signal),
      ]);
      return {
        students: students.map(studentView),
        teams: teams.map(teamView),
        projects: projects.map((p) => ({
          slug: String(p.id),
          name: p.title,
          description: p.description,
          active: p.status !== "completed",
        })),
      };
    },
  });
  return {
    ...(query.data ?? { students: [], teams: [], projects: [] }),
    loading: query.isFetching,
    error: query.error,
  };
}
export function descriptionExcerpt(description: string, query: string) {
  const index = description
    .toLocaleLowerCase("ru")
    .indexOf(query.trim().toLocaleLowerCase("ru"));
  return index > 40 ? "…" + description.slice(index - 20) : description;
}
