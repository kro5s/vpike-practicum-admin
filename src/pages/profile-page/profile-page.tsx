import { useState } from "react";
import { AppSidebar } from "../../components/app-sidebar";
import { AppTopbar } from "../../components/app-topbar";
import styles from "./profile-page.module.css";
import { useDocumentTitle } from "../../hooks/use-document-title";

export function ProfilePage() {
  useDocumentTitle("Профиль");
  const [savedProfile, setSavedProfile] = useState({
    email: "semenov_anton@gmail.com",
    surname: "Семенов",
    name: "Антон",
    patronymic: "Александрович",
  });
  const [profile, setProfile] = useState(savedProfile);
  const changed = Object.entries(profile).some(
    ([name, value]) => savedProfile[name as keyof typeof profile] !== value,
  );
  const [passwordReady, setPasswordReady] = useState(false);
  const [notice, setNotice] = useState("");

  function updateProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavedProfile(profile);
    setNotice("Личные данные сохранены.");
  }

  function updatePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("Запрос на смену пароля отправлен.");
    event.currentTarget.reset();
    setPasswordReady(false);
  }

  return (
    <div className={styles.application}>
      <AppSidebar />
      <AppTopbar />
      <main className={styles.main}>
        <h1>Мой профиль</h1>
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
                <button
                  className={styles.primaryButton}
                  type="submit"
                  disabled={!changed}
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
                  autoComplete="current-password"
                  required
                />
              </label>
              <label>
                Новый пароль
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  pattern="(?=.*[a-zа-яё])(?=.*[A-ZА-ЯЁ])(?=.*[0-9]).{12,}"
                  title="Минимум 12 символов, включая строчные и заглавные буквы и цифры"
                  required
                />
              </label>
              <p className={styles.ssoNote}>
                Вы входите через корпоративный SSO.
                <br />
                Пароль нужен только для входа по почте, если SSO недоступен.
              </p>
              <div className={styles.formFooter}>
                <button
                  className={styles.primaryButton}
                  type="submit"
                  disabled={!passwordReady}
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
