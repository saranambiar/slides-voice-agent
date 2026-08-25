import { RULE_LIST, RULE_MANIFEST } from "../content/manifest";
import type { ProductState, RuleId } from "../state/types";

function Icon({ name }: { name: "mafia" | "town" | "night" | "day" | "moderator" | "villager" | "doctor" | "detective" | "win" }) {
  const common = { width: 24, height: 24, viewBox: "0 0 32 32", fill: "none", "aria-hidden": true as const };
  if (name === "mafia") {
    return (
      <svg {...common}>
        <circle cx="16" cy="12" r="6" stroke="#9f2925" strokeWidth="2" />
        <path d="M8 28c1.5-7 14.5-7 16 0" stroke="#9f2925" strokeWidth="2" />
        <path d="M10 11h12M12 7h8" stroke="#201b15" strokeWidth="2" />
      </svg>
    );
  }
  if (name === "town") {
    return (
      <svg {...common}>
        <circle cx="10" cy="13" r="4" stroke="#201b15" strokeWidth="2" />
        <circle cx="22" cy="13" r="4" stroke="#201b15" strokeWidth="2" />
        <path d="M4 27c1-6 11-6 12 0M16 27c1-6 11-6 12 0" stroke="#201b15" strokeWidth="2" />
      </svg>
    );
  }
  if (name === "night") {
    return (
      <svg {...common}>
        <path d="M20 8a8 8 0 1 0 4 12 10 10 0 0 1-4-12Z" stroke="#201b15" strokeWidth="2" />
      </svg>
    );
  }
  if (name === "day") {
    return (
      <svg {...common}>
        <circle cx="16" cy="16" r="5" stroke="#c45c26" strokeWidth="2" />
        <path d="M16 4v3M16 25v3M4 16h3M25 16h3M7 7l2 2M23 23l2 2M7 25l2-2M23 9l2-2" stroke="#c45c26" strokeWidth="2" />
      </svg>
    );
  }
  if (name === "moderator") {
    return (
      <svg {...common}>
        <rect x="7" y="10" width="18" height="12" rx="3" stroke="#201b15" strokeWidth="2" />
        <path d="M11 16h10M16 10v12" stroke="#201b15" strokeWidth="2" />
      </svg>
    );
  }
  if (name === "villager") {
    return (
      <svg {...common}>
        <circle cx="16" cy="12" r="5" stroke="#201b15" strokeWidth="2" />
        <path d="M7 27c1.5-7 16.5-7 18 0" stroke="#201b15" strokeWidth="2" />
      </svg>
    );
  }
  if (name === "doctor") {
    return (
      <svg {...common}>
        <rect x="8" y="8" width="16" height="16" rx="3" stroke="#3a4b3c" strokeWidth="2" />
        <path d="M16 11v10M11 16h10" stroke="#3a4b3c" strokeWidth="2" />
      </svg>
    );
  }
  if (name === "detective") {
    return (
      <svg {...common}>
        <circle cx="14" cy="14" r="6" stroke="#201b15" strokeWidth="2" />
        <path d="M18 18l7 7" stroke="#201b15" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M8 18l4 4 12-12" stroke="#3a4b3c" strokeWidth="2" />
    </svg>
  );
}

export function OverviewSlide() {
  return (
    <article className="slide-paper doodle">
      <p className="slide-num">1.</p>
      <h2 data-font-role="headline">Someone Is Lying Already</h2>
      <p className="lede" data-font-role="body">Mafia in 30 seconds. Two teams, a night/day loop, and a vote that ends friendships for about four minutes.</p>
      <div className="vs-row">
        <section className="doodle-card accent-red">
          <Icon name="mafia" />
          <h3>Mafia</h3>
          <p>A small group who already know each other. Eliminate Town without getting caught.</p>
        </section>
        <span className="vs-mark">vs</span>
        <section className="doodle-card">
          <Icon name="town" />
          <h3>Town</h3>
          <p>Everyone else. They do not know who the Mafia are. Find them and vote them out.</p>
        </section>
      </div>
      <div className="loop-row">
        <section className="doodle-card tight">
          <Icon name="night" />
          <h3>Night</h3>
          <p>Eyes closed. Mafia pick a target. Special roles act in secret.</p>
        </section>
        <section className="doodle-card tight">
          <Icon name="day" />
          <h3>Day</h3>
          <p>Everyone wakes, argues, then votes someone out.</p>
        </section>
        <section className="doodle-card tight">
          <Icon name="win" />
          <h3>Winning</h3>
          <p>Town wins if all Mafia are gone. Mafia wins if they equal or outnumber Town.</p>
        </section>
      </div>
      <p className="sticky-note">Your friends will lie to your face. This is permitted.</p>
    </article>
  );
}

export function RolesSlide() {
  const roles = [
    ["moderator", "Moderator", "Knows everything, plays nothing. Runs night calls and announces only the public result."] as const,
    ["mafia", "Mafia", "Know their teammates. Agree on one kill at night. Look innocent all day."] as const,
    ["villager", "Villager", "No night power. Watch, accuse, bluff, and vote."] as const,
    ["doctor", "Doctor", "Protects one player each night. If Mafia hit that player, they live."] as const,
    ["detective", "Detective", "Checks one player each night. The Moderator privately says Mafia or not."] as const,
  ];
  return (
    <article className="slide-paper doodle">
      <p className="slide-num">2.</p>
      <h2 data-font-role="headline">The Usual Suspects</h2>
      <div className="role-list">
        {roles.map(([icon, title, copy]) => (
          <section className="role-row" key={title}>
            <span className={`role-badge ${icon}`}>
              <Icon name={icon} />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          </section>
        ))}
      </div>
      <p className="sticky-note">Doctor and Detective are Town with extra tools. 8 players: 2 Mafia, 1 Doctor, 1 Detective, 4 Villagers, plus a Moderator.</p>
    </article>
  );
}

export function NightSlide() {
  const steps = [
    ["01", "mafia", "Mafia wake", "Silently agree on one player to kill, then close their eyes."],
    ["02", "doctor", "Doctor wakes", "Silently choose one player to save, then close their eyes."],
    ["03", "detective", "Detective wakes", "Point to one player. Moderator silently signals Mafia or not."],
    ["04", "day", "Everyone wakes", "Moderator announces only what the table is allowed to know."],
  ] as const;
  return (
    <article className="slide-paper doodle">
      <p className="slide-num">3.</p>
      <h2 data-font-role="headline">Night Shift</h2>
      <p className="lede">Everyone closes their eyes. The Moderator walks the roles in this order.</p>
      <div className="night-steps">
        {steps.map(([number, icon, title, copy]) => (
          <section className="doodle-card tight" key={title}>
            <span className="step-num">{number}</span>
            <Icon name={icon} />
            <h3>{title}</h3>
            <p>{copy}</p>
          </section>
        ))}
      </div>
      <div className="two-col">
        <section className="doodle-card">
          <h3>Same target, Doctor saved</h3>
          <p>That player lives. Do not say who was targeted or who was saved.</p>
        </section>
        <section className="doodle-card">
          <h3>Doctor missed</h3>
          <p>Announce the death. Still hide private night choices.</p>
        </section>
      </div>
      <p className="sticky-note">No peeking. Yes, we can hear you moving.</p>
    </article>
  );
}

export function DaySlide() {
  return (
    <article className="slide-paper doodle">
      <p className="slide-num">4.</p>
      <h2 data-font-role="headline">The Public Trial</h2>
      <p className="lede">“Everybody, wake up.” Then the table argues its way toward a vote.</p>
      <div className="flow-row">
        <span>Night result</span>
        <span>Discussion</span>
        <span>Accuse</span>
        <span>Defend</span>
        <span>Vote</span>
        <span>Eliminate</span>
      </div>
      <div className="two-col">
        <section className="doodle-card">
          <h3>How the day runs</h3>
          <p>Announce who died or that nobody died. Discuss. Vote. Most votes leave. Then check the win.</p>
        </section>
        <section className="doodle-card accent-red">
          <h3>Win check</h3>
          <p>All Mafia gone: Town wins. Mafia ≥ Town: Mafia wins. Otherwise, go back to night.</p>
        </section>
      </div>
      <blockquote className="quote-box">
        “I know it’s her.”
        <small>Evidence: none yet. Still a legal argument.</small>
      </blockquote>
    </article>
  );
}

export function DisputesSlide() {
  return (
    <article className="slide-paper doodle">
      <p className="slide-num">5.</p>
      <h2 data-font-role="headline">The Rules Everyone Fights About</h2>
      <p className="lede">These are not universal commandments. Pick them before the first accusation.</p>
      <table className="rules-table doodle-table">
        <thead>
          <tr>
            <th>The argument</th>
            <th>Option A</th>
            <th>Option B</th>
          </tr>
        </thead>
        <tbody>
          {RULE_LIST.map((rule) => (
            <tr key={rule.id}>
              <td>{rule.prompt}</td>
              <td>{rule.options[0].label}</td>
              <td>{rule.options[1].label}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sticky-note">There is no single correct answer. Write tonight’s version on the next slide.</p>
    </article>
  );
}

const RULE_GROUPS: { title: string; ids: RuleId[] }[] = [
  { title: "Doctor", ids: ["doctor_self_save", "consecutive_saves"] },
  { title: "Death", ids: ["role_reveal", "dead_players"] },
  { title: "Voting", ids: ["tie_vote"] },
  { title: "First night", ids: ["first_night"] },
];

export function AgreementSlide({
  state,
  onDownload,
  onRuleChange,
  captureOnly = false,
}: {
  state: ProductState;
  onDownload: () => void;
  onRuleChange?: (ruleId: RuleId, value: string) => void;
  captureOnly?: boolean;
}) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <article className="slide-paper doodle agreement" data-agreement-surface="true">
      <p className="slide-num">6.</p>
      <h2 data-font-role="headline">Friendship Preservation Agreement</h2>
      <p className="lede" data-font-role="body">Official house rules. Screenshot before anyone remembers a different version.</p>
      <div className="rule-groups">
        {RULE_GROUPS.map((group) => (
          <section className="doodle-card tight" key={group.title}>
            <h3>{group.title}</h3>
            {group.ids.map((ruleId) => {
              const rule = RULE_MANIFEST[ruleId];
              const value = state.houseRules[ruleId];
              return (
                <div
                  key={ruleId}
                  className={`choice-row ${state.lastChangedRules.includes(ruleId) ? "changed" : ""}`}
                  data-rule-id={ruleId}
                >
                  <p>{rule.label}</p>
                  <div className="chip-row">
                    {rule.options.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        className={`chip ${value === option.value ? "selected" : ""}`}
                        disabled={captureOnly || !onRuleChange}
                        onClick={() => onRuleChange?.(ruleId, option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </div>
      <footer className="agreement-footer">
        <p className="signature">
          Dated {today}. By starting, we waive the right to say “that is not how we played it last time.”
        </p>
        {captureOnly ? null : (
          <button className="btn btn-positive" type="button" onClick={onDownload}>
            Download PDF
          </button>
        )}
      </footer>
    </article>
  );
}
