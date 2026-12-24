import { useRef, useState } from "react";
import { dateKey } from "../../data/date";
import calendar from "../../assets/icons/meeting-date.svg";
import arrow from "../../assets/icons/icon-02.svg";
import styles from "./period-picker.module.css";

export type Period = { from: Date; to: Date };

export function shiftDay(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function weekOf(date: Date): Period {
  const from = shiftDay(date, -((date.getDay() + 6) % 7));
  return { from, to: shiftDay(from, 6) };
}

function monthOf(date: Date, offset = 0): Period {
  const year = date.getFullYear();
  const month = date.getMonth() + offset;
  return {
    from: new Date(year, month, 1, 12),
    to: new Date(year, month + 1, 0, 12),
  };
}

const full = new Intl.DateTimeFormat("ru-RU", { dateStyle: "full" });
const short = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const monthName = new Intl.DateTimeFormat("ru-RU", {
  month: "long",
  year: "numeric",
});

export function PeriodPicker({
  value,
  today,
  onChange,
}: {
  value: Period;
  today: string;
  onChange: (period: Period) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [cursor, setCursor] = useState(value.from);
  const [from, setFrom] = useState(value.from);
  const [to, setTo] = useState<Date | null>(value.to);
  const now = new Date(today + "T12:00:00");
  const presets: [string, Period][] = [
    ["Сегодня", { from: now, to: now }],
    ["Завтра", { from: shiftDay(now, 1), to: shiftDay(now, 1) }],
    ["Прошлая неделя", weekOf(shiftDay(now, -7))],
    ["Эта неделя", weekOf(now)],
    ["Следующая неделя", weekOf(shiftDay(now, 7))],
    ["Прошлый месяц", monthOf(now, -1)],
    ["Этот месяц", monthOf(now)],
    ["Следующий месяц", monthOf(now, 1)],
  ];
  const month = monthOf(cursor);
  const first = weekOf(month.from).from;
  function apply(period: Period) {
    onChange(period);
    dialog.current?.close();
  }
  function choose(date: Date) {
    if (to) {
      setFrom(date);
      setTo(null);
    } else if (date < from) {
      setFrom(date);
      setTo(from);
    } else setTo(date);
  }
  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        aria-haspopup="dialog"
        onClick={() => {
          setCursor(value.from);
          setFrom(value.from);
          setTo(value.to);
          dialog.current?.showModal();
        }}
      >
        <img src={calendar} alt="" />
        {short.formatRange(value.from, value.to)}
        <img src={arrow} alt="" />
      </button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="period-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className={styles.panel}>
          <h2 id="period-title">Период встреч</h2>
          <div className={styles.body}>
            <div className={styles.presets}>
              {presets.map(([label, period]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={
                    !!to &&
                    dateKey(period.from) === dateKey(from) &&
                    dateKey(period.to) === dateKey(to)
                  }
                  onClick={() => apply(period)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div>
              <div className={styles.month}>
                <button
                  type="button"
                  aria-label="Предыдущий месяц"
                  onClick={() => setCursor(monthOf(cursor, -1).from)}
                >
                  <img src={arrow} alt="" />
                </button>
                <strong aria-live="polite">{monthName.format(cursor)}</strong>
                <button
                  type="button"
                  aria-label="Следующий месяц"
                  onClick={() => setCursor(monthOf(cursor, 1).from)}
                >
                  <img src={arrow} alt="" />
                </button>
              </div>
              <div className={styles.days}>
                {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => (
                  <span key={day}>{day}</span>
                ))}
                {Array.from({ length: 42 }, (_, index) => {
                  const date = shiftDay(first, index);
                  const key = dateKey(date);
                  const edge =
                    key === dateKey(from) || (to && key === dateKey(to));
                  return (
                    <button
                      key={key}
                      type="button"
                      className={
                        edge
                          ? styles.edge
                          : date.getMonth() !== cursor.getMonth()
                            ? styles.muted
                            : undefined
                      }
                      aria-pressed={date >= from && date <= (to ?? from)}
                      aria-current={key === today ? "date" : undefined}
                      aria-label={full.format(date)}
                      onClick={() => choose(date)}
                    >
                      {date.getDate()}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div className={styles.footer}>
            <span aria-live="polite">
              {to
                ? short.formatRange(from, to)
                : short.format(from) + " — выберите конец"}
            </span>
            <button type="button" onClick={() => dialog.current?.close()}>
              Отмена
            </button>
            <button
              type="button"
              className={styles.apply}
              onClick={() => apply({ from, to: to ?? from })}
            >
              {to ? "Применить" : "Один день"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
