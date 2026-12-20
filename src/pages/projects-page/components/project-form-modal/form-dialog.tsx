import {
  useEffect,
  useRef,
  type ReactNode,
  type FormEventHandler,
} from "react";
import styles from "./project-form-modal.module.css";

type Props = {
  pending?: boolean;
  error?: Error | null;
  title: string;
  submit: string;
  onClose: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
  className?: string;
};

export function FormDialog({
  pending,
  error,
  title,
  submit,
  onClose,
  onSubmit,
  children,
  className = "",
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`${styles.modal} ${className}`}
      aria-labelledby="dialog-title"
      onCancel={onClose}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form onSubmit={onSubmit}>
        <div className={styles.header}>
          <h2 id="dialog-title">{title}</h2>
          <button className={styles.close} type="button" onClick={onClose}>
            Закрыть
          </button>
        </div>
        <div className={styles.fields}>{children}</div>
        {error && <p role="alert">{error.message}</p>}
        <button disabled={pending} className={styles.submit} type="submit">
          {submit}
        </button>
      </form>
    </dialog>
  );
}
