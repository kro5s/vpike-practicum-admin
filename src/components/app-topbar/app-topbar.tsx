import { useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./app-topbar.module.css";
import searchIcon from "../../assets/icons/icon-07.svg";
import { SearchSuggestions } from "./search-suggestions";

type Props = {
  value?: string;
  onChange?: (value: string) => void;
};

export function AppTopbar({ value = "", onChange }: Props) {
  const navigate = useNavigate();
  const [localQuery, setLocalQuery] = useState("");
  const [open, setOpen] = useState(false);
  const query = onChange ? value : localQuery;
  const showSuggestions = open && !onChange && query.trim().length >= 2;

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = query.trim();
    if (normalized.length >= 2) {
      setOpen(false);
      navigate(`/search?q=${encodeURIComponent(normalized)}`);
    }
  }

  return (
    <header className={styles.topbar}>
      <form
        className={styles.search}
        role="search"
        onSubmit={submitSearch}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.currentTarget.querySelector("input")?.focus();
            setOpen(false);
          }
        }}
      >
        <img src={searchIcon} alt="" />
        <input
          aria-label="Поиск по проектам, командам, студентам"
          placeholder="Поиск по проектам, командам, студентам..."
          maxLength={200}
          autoComplete="off"
          value={query}
          aria-controls={showSuggestions ? "search-suggestions" : undefined}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setOpen(true);
            (onChange ?? setLocalQuery)(event.target.value);
          }}
        />
        {showSuggestions && (
          <SearchSuggestions query={query} onSelect={() => setOpen(false)} />
        )}
      </form>
    </header>
  );
}
