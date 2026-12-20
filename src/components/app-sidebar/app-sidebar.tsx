import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../auth-provider";
import styles from "./app-sidebar.module.css";
import homeIcon from "../../assets/icons/home.svg";
import teamsIcon from "../../assets/icons/icon-03.svg";
import studentsIcon from "../../assets/icons/icon-11.svg";
import projectsIcon from "../../assets/icons/icon-09.svg";
import meetingsIcon from "../../assets/icons/icon-10.svg";
import statisticsIcon from "../../assets/icons/statistics.svg";
import profileIcon from "../../assets/icons/icon-08.svg";
import logoutIcon from "../../assets/icons/icon-12.svg";

const sections = [
  { label: "Главная", icon: homeIcon, path: "/" },
  { label: "Команды", icon: teamsIcon, path: "/teams" },
  { label: "Студенты", icon: studentsIcon, path: "/students" },
  { label: "Проекты", icon: projectsIcon, path: "/projects" },
  { label: "Встречи", icon: meetingsIcon, path: "/meetings" },
  { label: "Статистика", icon: statisticsIcon, path: "/statistics" },
];

function Icon({ src }: { src: string }) {
  return (
    <span
      className={styles.iconBox}
      aria-hidden="true"
      style={{ maskImage: `url("${src}")` }}
    />
  );
}

function SectionLink({ label, icon, path }: (typeof sections)[number]) {
  return (
    <NavLink
      to={path}
      end={path === "/"}
      aria-label={label}
      className={({ isActive }) =>
        `${styles.link} ${isActive ? styles.active : ""}`
      }
    >
      <Icon src={icon} />
      <span>{label}</span>
    </NavLink>
  );
}

export function AppSidebar() {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>VPIKe</div>
      <nav className={styles.navigation} aria-label="Основная навигация">
        {sections.map((section) => (
          <SectionLink key={section.path} {...section} />
        ))}
      </nav>
      <div className={styles.footer}>
        <SectionLink path="/profile" label="Профиль" icon={profileIcon} />
        <button
          className={`${styles.link} ${styles.logout}`}
          type="button"
          aria-label="Выйти"
          onClick={() => {
            signOut();
            navigate("/login");
          }}
        >
          <Icon src={logoutIcon} />
          <span>Выйти</span>
        </button>
      </div>
    </aside>
  );
}
