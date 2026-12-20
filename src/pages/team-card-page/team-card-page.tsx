import { useState } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import { readTeams } from "../../data/teams";
import { readProjects } from "../../data/projects";
import { useDocumentTitle } from "../../hooks/use-document-title";
import { TeamProject } from "./team-project";
import {
  TeamHeading,
  ProjectHistory,
  UpcomingMeeting,
  TeamRoster,
} from "./team-details";
import styles from "./team-card-page.module.css";
import shared from "../projects-page/projects-page.module.css";

export function TeamCardPage() {
  const { teamId } = useParams();
  const [params] = useSearchParams();
  const [teams, setTeams] = useState(readTeams);
  const team = teams.find((t) => t.slug === teamId);
  const project = readProjects().find((p) => p.slug === params.get("project"));
  useDocumentTitle(team?.name ?? "Команда");
  if (!team) return <Navigate to="/teams" replace />;
  return (
    <div className={shared.application}>
      <AppSidebar />
      <AppTopbar />
      {project ? (
        <TeamProject
          key={`${team.slug}:${project.slug}:${params.get("period")}`}
          team={team}
          project={project}
          period={
            params.get("period") ??
            project.teamsByPeriod[0]?.period ??
            "Осень 2026"
          }
          onEdit={setTeams}
        />
      ) : (
        <main className={shared.main}>
          <TeamHeading team={team} onEdit={setTeams} />
          <div className={styles.summary}>
            <ProjectHistory team={team} />
            <UpcomingMeeting team={team} />
          </div>
          <TeamRoster team={team} key={team.slug} />
        </main>
      )}
    </div>
  );
}
