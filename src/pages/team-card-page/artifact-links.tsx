import type { Work } from "../../data/work";
import card from "../project-card-page/project-card-page.module.css";
export function ArtifactLinks({ artifacts }: { artifacts: Work["artifacts"] }) {
  return (
    <>
      <dl>
        {artifacts.map(({ id, name, url }) => (
          <div key={id}>
            <dt>{name}</dt>
            <dd>
              <a href={url} target="_blank" rel="noreferrer">
                {url}
              </a>
            </dd>
          </div>
        ))}
      </dl>
      {!artifacts.length && <p className={card.emptyTeams}>Ссылок пока нет.</p>}
    </>
  );
}
