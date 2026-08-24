import { RULE_LIST, optionLabel } from "../content/manifest";
import type { ProductState } from "../state/types";

export function OverviewSlide() {
  return (
    <article className="slide-grid">
      <div className="span-12">
        <p className="kicker" data-font-role="label">The game</p>
        <h2 className="headline" data-font-role="headline" style={{ fontSize: "var(--text-headline-xl)", margin: "0 0 16px" }}>
          Someone Is Lying Already
        </h2>
        <p data-font-role="body" style={{ fontSize: "var(--text-body-lg)", maxWidth: 720 }}>
          Mafia versus the town. Lying is mandatory. Taking it personally is technically optional.
        </p>
      </div>
      <div className="span-4 role-card">
        <h3>Night</h3>
        <p>Hidden roles do their quiet work while everyone else pretends to sleep.</p>
      </div>
      <div className="span-4 role-card">
        <h3>Day</h3>
        <p>The table argues, votes, and usually sends someone packing.</p>
      </div>
      <div className="span-4 role-card">
        <h3>Win</h3>
        <p>Town clears the Mafia, or Mafia equal the town. That is the whole war.</p>
      </div>
    </article>
  );
}

export function RolesSlide() {
  const roles = [
    ["Moderator", "Keeps the night honest and the secrets boring."],
    ["Mafia", "Eliminate town. Look innocent. Definitely do not over-explain."],
    ["Villagers", "No night power. Plenty of daytime opinions."],
    ["Doctor", "Protects one player each night. Sometimes themselves, depending on your friends."],
    ["Detective", "Investigates one player a night and tries not to get caught knowing things."],
  ];
  return (
    <article>
      <p className="kicker">The table</p>
      <h2 className="headline" data-font-role="headline" style={{ fontSize: "var(--text-headline-lg)" }}>The Usual Suspects</h2>
      <div className="slide-grid" style={{ marginTop: 24 }}>
        {roles.map(([title, copy]) => (
          <div className="span-4 role-card" key={title}>
            <h3>{title}</h3>
            <p>{copy}</p>
          </div>
        ))}
      </div>
    </article>
  );
}

export function NightSlide() {
  const steps = [
    "Everyone closes their eyes.",
    "Mafia choose a target.",
    "The Doctor chooses someone to protect.",
    "The Detective investigates one player.",
    "The moderator resolves it all in silence.",
  ];
  return (
    <article>
      <p className="kicker">Eyes closed</p>
      <h2 className="headline" data-font-role="headline" style={{ fontSize: "var(--text-headline-lg)" }}>Night Shift</h2>
      <div style={{ marginTop: 24 }}>
        {steps.map((step, index) => (
          <div className="phase-item" key={step} style={{ marginBottom: 12 }}>
            <h3>{String(index + 1).padStart(2, "0")}</h3>
            <p>{step}</p>
          </div>
        ))}
      </div>
    </article>
  );
}

export function DaySlide() {
  const steps = [
    "The moderator announces who made it through the night.",
    "Survivors accuse, defend, and perform extremely normal friendship.",
    "Nominate. Vote. Someone usually leaves.",
    "Repeat until a team wins.",
  ];
  return (
    <article>
      <p className="kicker">Eyes open</p>
      <h2 className="headline" data-font-role="headline" style={{ fontSize: "var(--text-headline-lg)" }}>The Public Trial</h2>
      <div className="slide-grid" style={{ marginTop: 24 }}>
        {steps.map((step) => (
          <div className="span-6 phase-item" key={step}>
            <p>{step}</p>
          </div>
        ))}
      </div>
    </article>
  );
}

export function DisputesSlide() {
  return (
    <article>
      <p className="kicker">Variants, not commandments</p>
      <h2 className="headline" data-font-role="headline" style={{ fontSize: "var(--text-headline-lg)" }}>
        The Rules Everyone Fights About
      </h2>
      <div className="slide-grid" style={{ marginTop: 24 }}>
        {RULE_LIST.map((rule) => (
          <div className="span-6 rule-card" key={rule.id}>
            <h3>{rule.prompt}</h3>
            <p className="muted">{rule.description}</p>
            <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
              {rule.options.map((option) => (
                <span className="chip" key={option.value}>
                  {option.label}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}

export function AgreementSlide({
  state,
  onDownload,
}: {
  state: ProductState;
  onDownload: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <article className="agreement" data-agreement-surface="true">
      <span className="stamp">Ratified</span>
      <p className="kicker">House rules · revision {state.rulesRevision}</p>
      <h2 className="headline" data-font-role="headline" style={{ fontSize: "var(--text-headline-lg)", maxWidth: "80%" }}>
        Friendship Preservation Agreement
      </h2>
      <p data-font-role="body">
        This group agrees to the following Mafia house rules so nobody has to reconstruct them from vibes after midnight.
      </p>
      <div style={{ marginTop: 24 }}>
        {RULE_LIST.map((rule) => {
          const value = state.houseRules[rule.id];
          return (
            <div
              key={rule.id}
              className={`rule-row ${state.lastChangedRules.includes(rule.id) ? "changed" : ""}`}
              data-rule-id={rule.id}
            >
              <div>
                <strong>{rule.label}</strong>
                <div className="muted">{rule.description}</div>
              </div>
              <span className="chip">{optionLabel(rule.id, value)}</span>
            </div>
          );
        })}
      </div>
      <p className="muted" style={{ marginTop: 24 }}>
        Dated {today}. Friendships temporarily preserved. Legally binding in absolutely no jurisdiction.
      </p>
      <div style={{ marginTop: 24 }}>
        <button className="btn btn-positive" type="button" onClick={onDownload}>
          Download PDF
        </button>
      </div>
    </article>
  );
}
