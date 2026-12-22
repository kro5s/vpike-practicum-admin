import { useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import { meetingsOn, useMeetings, statusLabels } from "../../data/meetings";
import { useTeams } from "../../data/teams";
import { dateKey, practicumInstant } from "../../data/date";
import { useList, useToday, type Account } from "../../data/api";
import shared from "../projects-page/projects-page.module.css";
import { MeetingDialog } from "./meeting-dialog";
import addIcon from "../../assets/icons/icon-01.svg";
import chevronIcon from "../../assets/icons/icon-02.svg";
import styles from "./meetings-page.module.css";
import { useDocumentTitle } from "../../hooks/use-document-title";

type ViewMode = "list" | "month";

function startOfWeek(date: Date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7));
  return result;
}

function formatShortDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("ru-RU", {
    weekday: "short",
    day: "numeric",
    month: "short",
  })
    .format(date)
    .replaceAll(".", "");
}

function formatRange(date: Date) {
  const first = startOfWeek(date);
  const last = new Date(first);
  last.setDate(first.getDate() + 6);
  const format = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
  });
  return `${format.format(first)} - ${format.format(last)} ${last.getFullYear()}`;
}

export function MeetingsPage() {
  useDocumentTitle("Встречи");
  const { state } = useLocation();
  const today = useToday();

  const [mode, setMode] = useState<ViewMode>(
    state?.mode === "month" ? "month" : "list",
  );
  const [focusDate, setFocusDate] = useState(
    () => new Date((state?.date ?? today) + "T12:00:00"),
  );
  const [team, setTeam] = useState("");
  const [curator, setCurator] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [showCanceled, setShowCanceled] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const optionsRef = useRef<HTMLDetailsElement>(null);

  const rangeStart = startOfWeek(
    mode === "list"
      ? focusDate
      : new Date(focusDate.getFullYear(), focusDate.getMonth(), 1),
  );
  const rangeEnd = new Date(rangeStart);
  rangeEnd.setDate(rangeStart.getDate() + (mode === "list" ? 7 : 42));
  const meetingList = useMeetings({
    starts_from: practicumInstant(dateKey(rangeStart)),
    starts_before: practicumInstant(dateKey(rangeEnd)),
  });
  function visibleMeetings(date: string) {
    return meetingsOn(meetingList, date).filter(
      (meeting) =>
        (meeting.status !== "canceled" || showCanceled) &&
        (!team || meeting.teamSlug === team) &&
        (!curator ||
          meeting.curators.some((c) => c.account_id === Number(curator))) &&
        (!onlyMine || meeting.mine),
    );
  }
  const teamOptions = useTeams().map((t) => [t.slug, t.name]);
  const curators = [...useList<Account>("/accounts?system_role=curator")].sort(
    (a, b) => a.full_name.localeCompare(b.full_name, "ru"),
  );
  const weekStart = startOfWeek(focusDate);
  const weekMeetings = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(date.getDate() + index);
    return visibleMeetings(dateKey(date));
  }).flat();
  const monthCells = useMemo(() => {
    const first = new Date(
      focusDate.getFullYear(),
      focusDate.getMonth(),
      1,
      12,
    );
    const gridStart = startOfWeek(first);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + index);
      return date;
    });
  }, [focusDate]);

  function changeDate(direction: number) {
    setFocusDate((date) => {
      const next = new Date(date);
      if (mode === "list") next.setDate(date.getDate() + direction * 7);
      else next.setMonth(date.getMonth() + direction, 1);
      return next;
    });
  }

  function goToToday() {
    setFocusDate(new Date(today + "T12:00:00"));
  }

  return (
    <div className={styles.application}>
      <AppSidebar />
      <AppTopbar />
      <main className={styles.main}>
        <div className={styles.heading}>
          <h1>Календарь встреч</h1>
          <button
            className={styles.primaryButton}
            type="button"
            onClick={() => setIsCreateOpen(true)}
          >
            <img src={addIcon} alt="" /> Встреча
          </button>
        </div>

        <div className={styles.toolbar}>
          <button
            className={styles.todayButton}
            type="button"
            onClick={goToToday}
          >
            Сегодня
          </button>
          <div className={styles.dateControls} aria-label="Период встреч">
            <button
              type="button"
              aria-label="Предыдущий период"
              onClick={() => changeDate(-1)}
            >
              <img src={chevronIcon} alt="" />
            </button>
            <button
              type="button"
              aria-label="Следующий период"
              onClick={() => changeDate(1)}
            >
              <img src={chevronIcon} alt="" />
            </button>
          </div>
          <h2 className={styles.dateHeading}>
            {mode === "list"
              ? formatRange(focusDate)
              : new Intl.DateTimeFormat("ru-RU", {
                  month: "long",
                  year: "numeric",
                })
                  .format(focusDate)
                  .replace(/ г\.$/, "")}
          </h2>
          <label className={styles.select}>
            <select
              aria-label="Команда"
              value={team}
              onChange={(event) => setTeam(event.target.value)}
            >
              <option value="">Все команды</option>
              {teamOptions.map(([slug, name]) => (
                <option key={slug} value={slug}>
                  {name}
                </option>
              ))}
            </select>
            <img src={chevronIcon} alt="" />
          </label>
          <details
            className={styles.options}
            ref={optionsRef}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                event.currentTarget.open = false;
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && optionsRef.current) {
                optionsRef.current.open = false;
                optionsRef.current.querySelector("summary")?.focus();
              }
            }}
          >
            <summary
              aria-label="Дополнительные фильтры"
              className={styles.moreButton}
            >
              ⋮
            </summary>
            <div className={styles.filters}>
              <label className={styles.select}>
                <select
                  aria-label="Куратор"
                  value={curator}
                  onChange={(event) => setCurator(event.target.value)}
                >
                  <option value="">Все кураторы</option>
                  {curators.map(({ id, full_name, email }) => (
                    <option key={id} value={id}>
                      {full_name} · {email}
                    </option>
                  ))}
                </select>
                <img src={chevronIcon} alt="" />
              </label>
              <label className={styles.onlyMine}>
                <input
                  type="checkbox"
                  checked={onlyMine}
                  onChange={(event) => setOnlyMine(event.target.checked)}
                />
                Только мои
              </label>
              <label className={styles.onlyMine}>
                <input
                  type="checkbox"
                  checked={showCanceled}
                  onChange={(event) => setShowCanceled(event.target.checked)}
                />
                Показать отменённые встречи
              </label>
            </div>
          </details>
          <div
            className={styles.viewSwitch}
            role="group"
            aria-label="Вид календаря"
          >
            <button
              className={mode === "month" ? styles.selectedView : ""}
              type="button"
              aria-pressed={mode === "month"}
              onClick={() => setMode("month")}
            >
              Месяц
            </button>
            <button
              className={mode === "list" ? styles.selectedView : ""}
              type="button"
              aria-pressed={mode === "list"}
              onClick={() => setMode("list")}
            >
              Список
            </button>
          </div>
        </div>
        {mode === "list" ? (
          <div
            className={`${styles.tableScroll} ${shared.stacked}`}
            role="region"
            aria-label="Встречи за выбранную неделю"
            tabIndex={0}
          >
            <table className={styles.table}>
              <caption className={styles.visuallyHidden}>
                Встречи за неделю
              </caption>
              <thead>
                <tr>
                  <th scope="col">Дата</th>
                  <th scope="col">Время</th>
                  <th scope="col">Команда</th>
                  <th scope="col">Проект</th>
                  <th scope="col">Кураторы</th>
                  <th scope="col">Статус</th>
                </tr>
              </thead>
              <tbody>
                {weekMeetings.map((meeting) => (
                  <tr key={meeting.id}>
                    <th scope="row">
                      <Link
                        className={styles.dateLink}
                        to={`/meetings/${meeting.id}`}
                        state={{ mode }}
                      >
                        <time dateTime={meeting.date}>
                          {formatShortDate(meeting.date)}
                        </time>
                        {meeting.title}
                      </Link>
                    </th>
                    <td data-label="Время начала">
                      <time dateTime={meeting.starts_at}>{meeting.start}</time>
                    </td>
                    <td data-label="Команда">
                      <Link
                        className={styles.teamLink}
                        to={
                          `/teams/${meeting.teamSlug}` +
                          (meeting.project_team_id
                            ? "?assignment=" + meeting.project_team_id
                            : "")
                        }
                      >
                        {meeting.team}
                      </Link>
                      <small>{meeting.university}</small>
                    </td>
                    <td data-label="Проект">{meeting.project}</td>
                    <td data-label="Кураторы">
                      {!meeting.curators.length && "—"}
                      <ol className={styles.curators}>
                        {meeting.curators.map(({ account_id, full_name }) => (
                          <li key={account_id}>{full_name}</li>
                        ))}
                      </ol>
                    </td>
                    <td data-label="Статус">
                      <span
                        className={`${styles.status} ${styles[meeting.status]}`}
                      >
                        {statusLabels[meeting.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {weekMeetings.length === 0 && (
              <p className={styles.empty}>На этой неделе встреч нет.</p>
            )}
          </div>
        ) : (
          <div
            className={styles.calendarScroll}
            role="region"
            aria-label="Календарь встреч по месяцам"
            tabIndex={0}
          >
            <div className={styles.calendar} role="grid">
              <div className={styles.weekHeader} role="row">
                {[
                  "Понедельник",
                  "Вторник",
                  "Среда",
                  "Четверг",
                  "Пятница",
                  "Суббота",
                  "Воскресенье",
                ].map((day) => (
                  <div
                    className={styles.dayHeading}
                    role="columnheader"
                    key={day}
                  >
                    {day}
                  </div>
                ))}
              </div>
              {monthCells.map((date) => {
                const key = dateKey(date);
                const items = visibleMeetings(key);
                const isOutside = date.getMonth() !== focusDate.getMonth();
                return (
                  <div
                    className={`${styles.dayCell} ${isOutside ? styles.outsideMonth : ""}`}
                    role="gridcell"
                    key={key}
                  >
                    <time dateTime={key}>
                      <span>{date.getDate()}</span>
                      <strong>{formatShortDate(key)}</strong>
                    </time>
                    {items.map((meeting) => (
                      <Link
                        className={`${styles.calendarEvent} ${styles[meeting.status]}`}
                        aria-label={`${meeting.start} · ${meeting.title} · ${meeting.team} · ${statusLabels[meeting.status]}`}
                        to={`/meetings/${meeting.id}`}
                        state={{ mode }}
                        key={meeting.id}
                      >
                        <time>{meeting.start}</time>{" "}
                        <span>
                          {meeting.team} · {meeting.title} ·{" "}
                          {statusLabels[meeting.status]}
                        </span>
                      </Link>
                    ))}
                  </div>
                );
              })}
              {!monthCells.some(
                (date) => visibleMeetings(dateKey(date)).length,
              ) && (
                <p className={styles.emptyMonth}>За этот период встреч нет.</p>
              )}
            </div>
          </div>
        )}
        {isCreateOpen && (
          <MeetingDialog
            onClose={() => setIsCreateOpen(false)}
            onSave={(date) => {
              setFocusDate(new Date(date + "T12:00:00"));
              setMode("list");
              setTeam("");
              setCurator("");
              setOnlyMine(false);
              setIsCreateOpen(false);
            }}
          />
        )}
      </main>
    </div>
  );
}
