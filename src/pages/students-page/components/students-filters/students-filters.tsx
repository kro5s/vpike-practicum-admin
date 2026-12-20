import styles from "../../../projects-page/projects-page.module.css";
import filters from "./students-filters.module.css";
import searchIcon from "../../../../assets/icons/student-search.svg";
import chevronIcon from "../../../../assets/icons/icon-02.svg";

type Props = {
  search: string;
  onSearchChange: (value: string) => void;
  university: string;
  onUniversityChange: (value: string) => void;
  team: string;
  onTeamChange: (value: string) => void;
  term?: string;
  highlightedTerm: string;
  onTermChange: (value: string) => void;
  onReset: () => void;
  count: number;
};

function FilterSelect({
  label,
  value,
  onChange,
  options,
  placeholder,
  className = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  className?: string;
}) {
  return (
    <label className={`${styles.select} ${className}`}>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {placeholder && (
          <option value="initial" hidden disabled>
            {placeholder}
          </option>
        )}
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
        options={["", "НИУ ВШЭ", "УРФУ", "УрГЭУ"]}
        className={filters.university}
      />
      <FilterSelect
        label="Все команды"
        value={props.team}
        onChange={props.onTeamChange}
        options={[
          "",
          "Архитекторы Будущего",
          "CloudNine",
          "DataPulse",
          "GreenWave",
          "Swift Crew",
        ]}
        className={filters.team}
      />
      <FilterSelect
        label="Все периоды"
        value={props.term ?? "initial"}
        placeholder={
          props.term === undefined ? props.highlightedTerm : undefined
        }
        onChange={props.onTermChange}
        options={[
          "",
          "Осень 2026",
          "Весна 2026",
          "Осень 2025",
          "Весна 2025",
          "Весна 2024",
        ]}
        className={filters.term}
      />
      <button className={styles.reset} onClick={props.onReset}>
        Сбросить
      </button>
      <span className={filters.count} aria-live="polite">
        {props.count}{" "}
        {props.count === 1
          ? "студент"
          : props.count > 1 && props.count < 5
            ? "студента"
            : "студентов"}
      </span>
    </div>
  );
}
