import { PageLoader, Spinner } from "../components/loading";
import { Component, Suspense, type ReactNode } from "react";
import { QueryErrorResetBoundary } from "@tanstack/react-query";
import { useAuth } from "../components/auth-provider";
import { Link, useLocation } from "react-router-dom";

class ErrorPanel extends Component<{ children: ReactNode; reset: () => void }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main style={{ padding: 32 }} role="alert">
        <p>Не удалось загрузить данные. {this.state.error.message}</p>
        <button
          onClick={() => {
            this.props.reset();
            this.setState({ error: null });
          }}
        >
          Повторить
        </button>{" "}
        <Link to="/">На главную</Link>
      </main>
    );
  }
}
export function QueryBoundary({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorPanel key={location.pathname + isAuthenticated} reset={reset}>
          <Suspense
            fallback={
              fallback ?? (isAuthenticated ? <PageLoader /> : <Spinner />)
            }
          >
            {children}
          </Suspense>
        </ErrorPanel>
      )}
    </QueryErrorResetBoundary>
  );
}
