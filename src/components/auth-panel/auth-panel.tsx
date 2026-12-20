import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth-provider";
import styles from "./auth-panel.module.css";
import loginEye from "../../assets/icons/login-eye.svg";
import registerEye from "../../assets/icons/register-eye.svg";

type AuthPanelProps = {
  mode: "login" | "register";
};

const initialValues = {
  firstName: "Пётр",
  lastName: "Смирнов",
  patronymic: "Михайлович",
  login: "semenov_anton@gmail.com",
  password: "Q1p9643.lpa7",
};

export function AuthPanel({ mode }: AuthPanelProps) {
  const isRegister = mode === "register";
  const [passwordVisible, setPasswordVisible] = useState(true);
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const eyeIcon = isRegister ? registerEye : loginEye;
  const form = useForm({
    defaultValues: initialValues,
    onSubmit: () => {
      signIn();
      navigate("/students");
    },
  });

  return (
    <main className={`${styles.page} ${isRegister ? styles.registerPage : ""}`}>
      <div className={styles.brand}>VPIKe</div>
      <form
        className={styles.panel}
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <h1>{isRegister ? "Регистрация" : "Авторизация"}</h1>
        {isRegister && (
          <>
            <form.Field name="firstName">
              {(field) => (
                <label>
                  Имя
                  <input
                    name={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                </label>
              )}
            </form.Field>
            <form.Field name="lastName">
              {(field) => (
                <label>
                  Фамилия
                  <input
                    name={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                </label>
              )}
            </form.Field>
            <form.Field name="patronymic">
              {(field) => (
                <label>
                  Отчество
                  <input
                    name={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                </label>
              )}
            </form.Field>
          </>
        )}
        <form.Field name="login">
          {(field) => (
            <label>
              Электронная почта
              <input
                name={field.name}
                type="email"
                autoComplete="username"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
              />
            </label>
          )}
        </form.Field>
        <form.Field name="password">
          {(field) => (
            <label>
              Пароль
              <span className={styles.passwordField}>
                <input
                  name={field.name}
                  autoComplete={
                    isRegister ? "new-password" : "current-password"
                  }
                  type={passwordVisible ? "text" : "password"}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
                <button
                  type="button"
                  aria-label={
                    passwordVisible ? "Скрыть пароль" : "Показать пароль"
                  }
                  onClick={() => setPasswordVisible((visible) => !visible)}
                >
                  <img src={eyeIcon} alt="" />
                </button>
              </span>
            </label>
          )}
        </form.Field>
        <div className={styles.actions}>
          <button className={styles.submit} type="submit">
            {isRegister ? "Зарегистрироваться" : "Войти"}
          </button>
          <button className={styles.sso} type="button">
            Войти через SSO
          </button>
        </div>
      </form>
    </main>
  );
}
