import { QueryBoundary } from "./QueryBoundary";
import { useMe } from "../data/api";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  useLocation,
  createBrowserRouter,
  RouterProvider,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";
import { StudentsPage } from "../pages/students-page";
import { StudentCardPage } from "../pages/student-card-page";
import { LoginPage } from "../pages/login-page";
import { RegistrationPage } from "../pages/registration-page";
import { TeamsPage } from "../pages/teams-page";
import { TeamCardPage } from "../pages/team-card-page";
import { ProjectsPage } from "../pages/projects-page";
import { ProjectCardPage } from "../pages/project-card-page";
import { HomePage } from "../pages/home-page";
import { MeetingsPage } from "../pages/meetings-page";
import { MeetingProvider } from "../pages/meeting-card-page";
import { ProfilePage } from "../pages/profile-page";
import { SearchPage } from "../pages/search-page";
import { StatisticsPage } from "../pages/statistics-page";
import { AuthProvider, useAuth } from "../components/auth-provider";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30000, retry: false, networkMode: "always" },
    mutations: { networkMode: "always" },
  },
});

const router = createBrowserRouter([
  {
    path: "*",
    element: (
      <QueryBoundary>
        <AppRoutes />
      </QueryBoundary>
    ),
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  );
}

function EmployeeRegistration() {
  return useMe().system_role === "admin" ? (
    <RegistrationPage />
  ) : (
    <Navigate to="/profile" replace />
  );
}
function AppRoutes() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const protectedPage = (page: React.ReactNode) =>
    isAuthenticated ? page : <Navigate to="/login" replace />;
  const guestPage = (page: React.ReactNode) =>
    isAuthenticated ? <Navigate to="/students" replace /> : page;

  return (
    <MeetingProvider key={location.pathname}>
      <Routes>
        <Route path="/login" element={guestPage(<LoginPage />)} />
        <Route
          path="/register"
          element={protectedPage(<EmployeeRegistration />)}
        />
        <Route path="/" element={protectedPage(<HomePage />)} />
        <Route
          path="/meetings/:meetingId"
          element={protectedPage(<MeetingsPage />)}
        />
        <Route path="/meetings" element={protectedPage(<MeetingsPage />)} />
        <Route path="/profile" element={protectedPage(<ProfilePage />)} />
        <Route path="/search" element={protectedPage(<SearchPage />)} />
        <Route
          path="/statistics/:curatorId?"
          element={protectedPage(<StatisticsPage />)}
        />
        <Route
          path="/students/:studentId"
          element={protectedPage(<StudentCardPage />)}
        />
        <Route path="/students" element={protectedPage(<StudentsPage />)} />
        <Route
          path="/teams/:teamId"
          element={protectedPage(<TeamCardPage />)}
        />
        <Route path="/teams" element={protectedPage(<TeamsPage />)} />
        <Route
          path="/projects/:projectId"
          element={protectedPage(<ProjectCardPage />)}
        />
        <Route path="/projects" element={protectedPage(<ProjectsPage />)} />
        <Route
          path="*"
          element={<Navigate to={isAuthenticated ? "/" : "/login"} replace />}
        />
      </Routes>
    </MeetingProvider>
  );
}
