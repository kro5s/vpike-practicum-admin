import { LoadingRow, Spinner } from "../../components/loading";
import { MeetingButton } from "../meeting-card-page";
import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import { PeriodPicker, shiftDay, weekOf, type Period } from "./period-picker";
import { useMeetingRows, statusLabels } from "../../data/meetings";
import type { Assignment } from "../../data/projects";
import { useTeamRows } from "../../data/teams";
import { dateKey, practicumInstant, practicumTime } from "../../data/date";
import { useRows, useRecordData, type Account } from "../../data/api";
import shared from "../projects-page/projects-page.module.css";
import { MeetingDialog } from "./meeting-dialog";
import addIcon from "../../assets/icons/icon-01.svg";
import chevronIcon from "../../assets/icons/icon-02.svg";
import styles from "./meetings-page.module.css";
import { useDocumentTitle } from "../../hooks/use-document-title";

type ViewMode = "list" | "month";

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

export function MeetingsPage() {
  useDocumentTitle("Встречи");
  const { state } = useLocation();
  const day = useRecordData<string>("/lookups/today");
  const today = day ?? practicumTime(new Date().toISOString()).date;

  const [mode, setMode] = useState<ViewMode>(
    state?.mode === "month" ? "month" : "list",
  );
  const [chosenDate, setFocusDate] = useState<Date | null>(null);
  const focusDate = useMemo(
    () => chosenDate ?? new Date((state?.date ?? today) + "T12:00:00"),
    [chosenDate, state?.date, today],
  );
  const [team, setTeam] = useState("");
  const [curator, setCurator] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [showCanceled, setShowCanceled] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const [selectedPeriod, setSelectedPeriod] = useState<Period | null>(null);
  const period = selectedPeriod ?? weekOf(focusDate);
  const monthStart = weekOf(
    new Date(focusDate.getFullYear(), focusDate.getMonth(), 1, 12),
  ).from;
  const rangeStart = mode === "list" ? period.from : monthStart;
  const rangeEnd =
    mode === "list" ? shiftDay(period.to, 1) : shiftDay(monthStart, 42);
  const meetingList = useMeetingRows({
    starts_from: practicumInstant(dateKey(rangeStart)),
    starts_before: practicumInstant(dateKey(rangeEnd)),
  });
  const filteredMeetings = (meetingList ?? []).filter(
    (meeting) =>
      meeting.date >= dateKey(rangeStart) &&
      meeting.date < dateKey(rangeEnd) &&
      (meeting.status !== "canceled" || showCanceled) &&
      (!team || meeting.teamSlug === team) &&
      (!curator ||
        meeting.curators.some((c) => c.account_id === Number(curator))) &&
      (!onlyMine || meeting.mine),
  );
  const assignments = useRows<Assignment>("/project-teams");
  const projectIds = useMemo(
    () => new Map(assignments?.map((a) => [a.id, a.project_id])),
    [assignments],
  );
  const teamRows = useTeamRows();
  const teams = teamRows ?? [];
  const universities = new Map(teams.map((t) => [t.slug, t.university]));
  const teamOptions = teams.map((t) => [t.slug, t.name]);
  const accountRows = useRows<Account>("/accounts?system_role=curator");
  const curators = [...(accountRows ?? [])].sort((a, b) =>
    a.full_name.localeCompare(b.full_name, "ru"),
  );
  const loading = !meetingList || !day || !accountRows || !teamRows;
  const monthCells = Array.from({ length: 42 }, (_, index) =>
    shiftDay(monthStart, index),
  );

  function changeMonth(direction: number) {
    setFocusDate(
      new Date(
        focusDate.getFullYear(),
        focusDate.getMonth() + direction,
        1,
        12,
      ),
    );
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
          {mode === "list" ? (
            <PeriodPicker
              value={period}
              today={today}
              onChange={(next) => {
                setSelectedPeriod(next);
                setFocusDate(next.from);
              }}
            />
          ) : (
            <>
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
                  aria-label="Предыдущий месяц"
                  onClick={() => changeMonth(-1)}
                >
                  <img src={chevronIcon} alt="" />
                </button>
                <button
                  type="button"
                  aria-label="Следующий месяц"
                  onClick={() => changeMonth(1)}
                >
                  <img src={chevronIcon} alt="" />
                </button>
              </div>
              <h2 className={styles.dateHeading}>
                {new Intl.DateTimeFormat("ru-RU", {
                  month: "long",
                  year: "numeric",
                })
                  .format(focusDate)
                  .replace(/ г\.$/, "")}
              </h2>
            </>
          )}
          <div
            className={styles.viewSwitch}
            role="group"
            aria-label="Вид календаря"
          >
            <button
              className={mode === "month" ? styles.selectedView : ""}
              type="button"
              aria-pressed={mode === "month"}
              onClick={() => {
                setSelectedPeriod(period);
                setMode("month");
              }}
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
        <div
          className={styles.filters}
          role="group"
          aria-label="Фильтры встреч"
        >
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
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(event) => setOnlyMine(event.target.checked)}
            />
            Только мои
          </label>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={showCanceled}
              onChange={(event) => setShowCanceled(event.target.checked)}
            />
            Показать отменённые встречи
          </label>
        </div>
        {mode === "list" ? (
          <div
            className={`${styles.tableScroll} ${shared.stacked}`}
            role="region"
            aria-label="Встречи за выбранный период"
            tabIndex={0}
          >
            <table className={styles.table}>
              <caption className={styles.visuallyHidden}>
                Встречи за выбранный период
              </caption>
              <thead>
                <tr>
                  <th scope="col">Название</th>
                  <th scope="col">Дата</th>
                  <th scope="col">Время</th>
                  <th scope="col">Команда</th>
                  <th scope="col">Проект</th>
                  <th scope="col">Кураторы</th>
                  <th scope="col">Статус</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <LoadingRow columns={7} />
                ) : (
                  filteredMeetings.map((meeting) => {
                    const projectId =
                      meeting.project_team_id &&
                      projectIds.get(meeting.project_team_id);
                    return (
                      <tr key={meeting.id}>
                        <th scope="row">
                          <MeetingButton
                            className={styles.cellLink}
                            id={meeting.id}
                          >
                            {meeting.title}
                          </MeetingButton>
                        </th>
                        <td data-label="Дата">
                          <time dateTime={meeting.date}>
                            {formatShortDate(meeting.date)}
                          </time>
                        </td>
                        <td data-label="Время начала">
                          <MeetingButton
                            id={meeting.id}
                            className={styles.cellLink}
                          >
                            <time dateTime={meeting.starts_at}>
                              {meeting.start}
                            </time>
                          </MeetingButton>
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
                            <small>
                              {universities.get(meeting.teamSlug) ?? "—"}
                            </small>
                          </Link>
                        </td>
                        <td data-label="Проект">
                          {projectId ? (
                            <Link
                              className={styles.cellLink}
                              to={`/projects/${projectId}`}
                            >
                              {meeting.project}
                            </Link>
                          ) : (
                            meeting.project
                          )}
                        </td>
                        <td data-label="Кураторы">
                          {!meeting.curators.length && "—"}
                          <ol className={styles.curators}>
                            {meeting.curators.map(
                              ({ account_id, full_name }) => (
                                <li key={account_id}>
                                  <Link
                                    className={styles.cellLink}
                                    to={`/statistics/${account_id}`}
                                  >
                                    {full_name}
                                  </Link>
                                </li>
                              ),
                            )}
                          </ol>
                        </td>
                        <td data-label="Статус">
                          <MeetingButton
                            id={meeting.id}
                            className={styles.cellLink}
                          >
                            <span
                              className={`${styles.status} ${styles[meeting.status]}`}
                            >
                              {statusLabels[meeting.status]}
                            </span>
                          </MeetingButton>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            {!loading && filteredMeetings.length === 0 && (
              <p className={styles.empty}>За этот период встреч нет.</p>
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
              {loading ? (
                <Spinner />
              ) : (
                monthCells.map((date) => {
                  const key = dateKey(date);
                  const items = filteredMeetings.filter(
                    (meeting) => meeting.date === key,
                  );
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
                        <MeetingButton
                          className={`${styles.calendarEvent} ${styles[meeting.status]}`}
                          aria-label={`${meeting.start} · ${meeting.title} · ${meeting.team} · ${statusLabels[meeting.status]}`}
                          id={meeting.id}

                          key={meeting.id}
                        >
                          <time>{meeting.start}</time>{" "}
                          <span>
                            {meeting.team} · {meeting.title} ·{" "}
                            {statusLabels[meeting.status]}
                          </span>
                        </MeetingButton>
                      ))}
                    </div>
                  );
                })
              )}
              {!loading && filteredMeetings.length === 0 && (
                <p className={styles.emptyMonth}>За этот период встреч нет.</p>
              )}
            </div>
          </div>
        )}
        {isCreateOpen && (
          <MeetingDialog
            onClose={() => setIsCreateOpen(false)}
            onSave={(date) => {
              const createdDay = new Date(date + "T12:00:00");
              setFocusDate(createdDay);
              if (date < dateKey(period.from) || date > dateKey(period.to))
                setSelectedPeriod(weekOf(createdDay));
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
