import { useRecordData } from "./api";

export type Artifact = { name: string; url: string };
export type Grade = {
  student_id: number;
  checkpoint: number;
  score: number | null;
  comment: string;
  account_id: number;
};
export type Work = {
  artifacts: (Artifact & { id: number })[];
  grades: Grade[];
};

export const workPath = (id: number) => "/project-teams/" + id + "/work";
export const useWork = (id: number) => useRecordData<Work>(workPath(id));

export function gradeKey(student: number, checkpoint: number) {
  return student + ":" + checkpoint;
}

export function parseScore(value: string) {
  if (!value) return null;
  if (!/^\d+$/.test(value) || Number(value) > 100) return undefined;
  return Number(value);
}
