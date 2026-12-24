import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { AppSidebar } from "./app-sidebar";
import { AppTopbar } from "./app-topbar";
import styles from "./loading.module.css";

export function Spinner({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={compact ? styles.compact : styles.spinner}
      role="status"
      aria-label="Загрузка"
    />
  );
}

export function LoadingRow({ columns }: { columns: number }) {
  return (
    <tr>
      <td colSpan={columns}>
        <Spinner />
      </td>
    </tr>
  );
}

export function PageLoader() {
  return (
    <>
      <AppSidebar />
      <AppTopbar />
      <main className={styles.page}>
        <Spinner />
      </main>
    </>
  );
}

export function LoadingDialog({
  onClose,
  drawer = false,
}: {
  onClose: () => void;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      className={drawer ? styles.drawer : styles.dialog}
      aria-label="Загрузка данных"
      ref={ref}
      onCancel={onClose}
    >
      <button type="button" onClick={onClose}>
        Закрыть
      </button>
      <Spinner />
    </dialog>
  );
}

export function FormBoundary({
  onClose,
  children,
}: {
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<LoadingDialog onClose={onClose} />}>
      {children}
    </Suspense>
  );
}
