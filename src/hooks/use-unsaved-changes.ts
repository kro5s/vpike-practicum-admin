import { useEffect, useRef } from "react";
import { useBlocker } from "react-router-dom";

// One guard per page, including browser Back, direct navigation and reload.
export function useUnsavedChanges(dirty: boolean) {
  const saved = useRef(false);
  useBlocker(
    () =>
      dirty &&
      !saved.current &&
      !window.confirm("Есть несохранённые изменения. Закрыть без сохранения?"),
  );
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      if (saved.current) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  return () => {
    saved.current = true;
  };
}
