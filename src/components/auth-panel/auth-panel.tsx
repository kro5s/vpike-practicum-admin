import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { useNavigate } from "react-router-dom";
import { api, setToken } from "../../data/api";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import styles from "./auth-panel.module.css";
import loginEye from "../../assets/icons/login-eye.svg";
import registerEye from "../../assets/icons/register-eye.svg";

type AuthPanelProps = {
  mode: "login" | "register";
};

const initialValues = {
  firstName: "",
  lastName: "",
  patronymic: "",
  login: "",
  password: "",
};

export function AuthPanel({ mode }: AuthPanelProps) {
  const isRegister = mode === "register";
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [showSsoHint, setShowSsoHint] = useState(false);
  const navigate = useNavigate();
  const client = useQueryClient();
  const submit = useMutation({
    mutationFn: async (value: typeof initialValues) => {
      const credentials = {
        email: value.login.trim(),
        password: value.password,
      };
      if (isRegister) {
        const fullName = [value.lastName, value.firstName, value.patronymic]
          .map((s) => s.trim())
          .filter(Boolean)
          .join(" ");
        if ([...fullName].length > 200)
          throw new Error("Сократите ФИО до 200 символов с учётом пробелов.");
        await api("/auth/register", "POST", {
          ...credentials,
          full_name: fullName,
        });
      } else {
        const { access_token } = await api<{ access_token: string }>(
          "/auth/login",
          "POST",
          credentials,
        );
        setToken(access_token);
      }
    },
    onSuccess: async () => {
      if (isRegister) await client.invalidateQueries({ queryKey: ["api"] });
      navigate(isRegister ? "/profile" : "/students", { replace: true });
    },
  });
  const eyeIcon = isRegister ? registerEye : loginEye;
  const form = useForm({
    defaultValues: initialValues,
    onSubmit: ({ value }) => submit.mutate(value),
  });

  return (
    <main className={`${styles.page} ${isRegister ? styles.registerPage : ""}`}>
      <div className={styles.brand}>VPIKe</div>
      <form
        className={styles.panel}
        onSubmit={(event) => {
          event.preventDefault();
          setShowSsoHint(false);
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
                    required
                    pattern=".*\S.*"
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
                    required
                    pattern=".*\S.*"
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
                required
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
                  required
                  minLength={isRegister ? 12 : 1}
                  maxLength={128}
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
          {submit.error && <p role="alert">{submit.error.message}</p>}
          <button
            disabled={submit.isPending}
            className={styles.submit}
            type="submit"
          >
            {isRegister ? "Создать куратора" : "Войти"}
          </button>
          {isRegister ? (
            <button type="button" onClick={() => navigate("/profile")}>
              Отмена
            </button>
          ) : (
            <>
              <button
                type="button"
                className={styles.sso}
                disabled={submit.isPending}
                onClick={() => setShowSsoHint(true)}
              >
                Войти через SSO
              </button>
              {showSsoHint && (
                <p role="status">Вход через SSO пока недоступен.</p>
              )}
            </>
          )}
        </div>
      </form>
    </main>
  );
}
