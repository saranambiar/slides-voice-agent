import { RULE_LIST, optionLabel, slideById } from "../content/manifest";
import type { ReactNode } from "react";
import type { ProductState } from "../state/types";

function SlideHeading({ id }: { id: ProductState["currentSlideId"] }) {
  const slide = slideById(id);
  return (
    <>
      <p className="kicker">{slide.kicker}</p>
      <h2 className="headline slide-title" data-font-role="headline">{slide.title}</h2>
    </>
  );
}

export function OverviewSlide() {
  return (
    <article className="slide-grid">
      <div className="span-12">
        <SlideHeading id="overview" />
        <p className="slide-lede" data-font-role="body">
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
      <SlideHeading id="roles" />
      <div className="slide-grid slide-content">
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
      <SlideHeading id="night_phase" />
      <div className="slide-content">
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
      <SlideHeading id="day_phase" />
      <div className="slide-grid slide-content">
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
      <SlideHeading id="rule_disputes" />
      <p className="slide-lede">There is no universal Mafia constitution. Pick the versions that keep this table moving.</p>
      <div className="dispute-list">
        {RULE_LIST.map((rule) => (
          <div className="dispute-row" key={rule.id}>
            <strong>{rule.prompt}</strong>
            <span className="muted">{rule.options.map((option) => option.label).join(" or ")}</span>
          </div>
        ))}
      </div>
    </article>
  );
}

export function AgreementDocument({
  state,
  action,
}: {
  state: ProductState;
  action?: ReactNode;
}) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <article className="agreement" data-agreement-surface="true">
      <span className="stamp">Ratified</span>
      <p className="kicker">House rules</p>
      <h2 className="headline slide-title" data-font-role="headline">Friendship Preservation Agreement</h2>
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
      <p className="muted agreement-footer">
        Dated {today}. Your rules are now legally binding in absolutely no jurisdiction.
      </p>
      {action ? <div className="agreement-action">{action}</div> : null}
    </article>
  );
}
