import styles from "../../../projects-page/projects-page.module.css";
import filters from "./students-filters.module.css";
import searchIcon from "../../../../assets/icons/student-search.svg";
import chevronIcon from "../../../../assets/icons/icon-02.svg";

type Props = {
  students: import("../../../../data/students").Student[];
  search: string;
  onSearchChange: (value: string) => void;
  university: string;
  onUniversityChange: (value: string) => void;
  team: string;
  teams: string[];
  onTeamChange: (value: string) => void;
  term?: string;

  onTermChange: (value: string) => void;
  onReset: () => void;
  count?: number;
};

function FilterSelect({
  label,
  value,
  onChange,
  options,

  className = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];

  className?: string;
}) {
  return (
    <label className={`${styles.select} ${className}`}>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option, index) => (
          <option key={option || "all"} value={option}>
            {index === 0 && !option ? label : option}
          </option>
        ))}
      </select>
      <img src={chevronIcon} alt="" />
    </label>
  );
}

export function StudentsFilters(props: Props) {
  return (
    <div className={`${styles.toolbar} ${filters.toolbar}`}>
      <label className={styles.search}>
        <img src={searchIcon} alt="" />
        <input
          aria-label="Поиск по ФИО или группе"
          placeholder="Поиск по ФИО или группе"
          value={props.search}
          onChange={(event) => props.onSearchChange(event.target.value)}
        />
      </label>
      <FilterSelect
        label="Все вузы"
        value={props.university}
        onChange={props.onUniversityChange}
        options={["", ...new Set(props.students.map((s) => s.university))]}
        className={filters.university}
      />
      <FilterSelect
        label="Все команды"
        value={props.team}
        onChange={props.onTeamChange}
        options={["", ...props.teams]}
        className={filters.team}
      />
      <FilterSelect
        label="Все периоды"
        value={props.term ?? ""}
        onChange={props.onTermChange}
        options={["", ...new Set(props.students.flatMap((s) => s.terms))]}
        className={filters.term}
      />
      <button className={styles.reset} onClick={props.onReset}>
        Сбросить
      </button>
      {props.count != null && (
        <span className={filters.count} aria-live="polite">
          {props.count}{" "}
          {props.count === 1
            ? "студент"
            : props.count > 1 && props.count < 5
              ? "студента"
              : "студентов"}
        </span>
      )}
    </div>
  );
}
