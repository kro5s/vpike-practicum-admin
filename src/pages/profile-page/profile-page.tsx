import { Link } from "react-router-dom";
import { api, useMe, useSave, setToken } from "../../data/api";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import styles from "./profile-page.module.css";
import { useDocumentTitle } from "../../hooks/use-document-title";

export function ProfilePage() {
  useDocumentTitle("Профиль");
  const me = useMe();
  const [surname, name = "", ...rest] = me.full_name.split(" ");
  const savedProfile = {
    surname,
    name,
    patronymic: rest.join(" "),
    email: me.email,
  };
  const [profile, setProfile] = useState(savedProfile);
  const changed = Object.entries(profile).some(
    ([name, value]) => savedProfile[name as keyof typeof profile] !== value,
  );
  const [passwordReady, setPasswordReady] = useState(false);
  const [notice, setNotice] = useState("");

  const save = useSave(
    async (data: typeof profile) => {
      const fullName = [data.surname, data.name, data.patronymic]
        .map((s) => s.trim())
        .filter(Boolean)
        .join(" ");
      if ([...fullName].length > 200)
        throw new Error("Сократите ФИО до 200 символов с учётом пробелов.");
      return api("/auth/me", "PATCH", {
        full_name: fullName,
        email: data.email.trim(),
      });
    },
    () => setNotice("Личные данные сохранены."),
  );
  const password = useMutation({
    mutationFn: (data: FormData) =>
      api("/auth/change-password", "POST", Object.fromEntries(data)),
    onSuccess: () => setToken(null),
  });
  function updateProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    save.mutate(profile);
  }
  function updatePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    password.mutate(new FormData(event.currentTarget));
  }
  return (
    <div className={styles.application}>
      <AppSidebar />
      <AppTopbar />
      <main className={styles.main}>
        <h1>Мой профиль</h1>
        {me.system_role === "admin" && (
          <Link to="/register">Создать куратора</Link>
        )}
        <div className={styles.columns}>
          <form className={styles.card} onSubmit={updateProfile}>
            <h2>Личные данные</h2>
            <div className={styles.cardBody}>
              <label>
                Электронная почта
                <input
                  type="email"
                  autoComplete="email"
                  value={profile.email}
                  onChange={(event) =>
                    setProfile({ ...profile, email: event.target.value })
                  }
                  required
                />
              </label>
              <div className={styles.nameFields}>
                <label>
                  Фамилия
                  <input
                    autoComplete="family-name"
                    pattern=".*\S.*"
                    value={profile.surname}
                    onChange={(event) =>
                      setProfile({ ...profile, surname: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Имя
                  <input
                    autoComplete="given-name"
                    pattern=".*\S.*"
                    value={profile.name}
                    onChange={(event) =>
                      setProfile({ ...profile, name: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Отчество
                  <input
                    autoComplete="additional-name"
                    value={profile.patronymic}
                    onChange={(event) =>
                      setProfile({ ...profile, patronymic: event.target.value })
                    }
                  />
                </label>
              </div>
              <div className={styles.formFooter}>
                {save.error && <p role="alert">{save.error.message}</p>}
                <button
                  className={styles.primaryButton}
                  type="submit"
                  disabled={!changed || save.isPending}
                >
                  Сохранить
                </button>
              </div>
            </div>
          </form>

          <form
            className={styles.card}
            onSubmit={updatePassword}
            onInput={(event) => {
              const inputs = event.currentTarget.querySelectorAll("input");
              setPasswordReady(
                Array.from(inputs).every((input) => input.value.length > 0),
              );
            }}
          >
            <h2>Смена пароля</h2>
            <div className={styles.cardBody}>
              <label>
                Текущий пароль
                <input
                  type="password"
                  name="current_password"
                  maxLength={128}
                  autoComplete="current-password"
                  required
                />
              </label>
              <label>
                Новый пароль
                <input
                  type="password"
                  name="new_password"
                  maxLength={128}
                  autoComplete="new-password"
                  minLength={12}
                  required
                />
              </label>
              <p className={styles.ssoNote}>
                После смены пароля потребуется войти заново.
              </p>
              <div className={styles.formFooter}>
                {password.error && <p role="alert">{password.error.message}</p>}
                <button
                  className={styles.primaryButton}
                  type="submit"
                  disabled={!passwordReady || password.isPending}
                >
                  Сменить пароль
                </button>
              </div>
            </div>
          </form>
        </div>
        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}
      </main>
    </div>
  );
}
