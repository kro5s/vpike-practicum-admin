import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import { useTeam, type TeamDetail } from "../../data/teams";
import { useProject } from "../../data/projects";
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
  const team = useTeam(Number(teamId));
  const assignment = team.history.find((a) =>
    params.has("assignment")
      ? String(a.id) === params.get("assignment")
      : String(a.project_id) === params.get("project") &&
        a.period_name === params.get("period"),
  );
  useDocumentTitle(team.name);
  if (params.has("project") && !assignment)
    return <Navigate replace to={"/teams/" + team.slug} />;
  return (
    <div className={shared.application}>
      <AppSidebar />
      <AppTopbar />
      {assignment ? (
        <AssignmentPage
          key={assignment.id}
          team={team}
          assignment={assignment}
        />
      ) : (
        <main className={shared.main}>
          <TeamHeading team={team} />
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

function AssignmentPage({
  team,
  assignment,
}: {
  team: TeamDetail;
  assignment: TeamDetail["history"][number];
}) {
  const { project } = useProject(assignment.project_id);
  const historical = useTeam(Number(team.slug), assignment.id);
  return (
    <TeamProject
      team={historical}
      currentTeam={team}
      project={project}
      period={assignment.period_name}
      assignment={assignment}
    />
  );
}
