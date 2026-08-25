import type { HouseRules, RuleId, SlideId } from "../state/types";

export type RuleOption = {
  value: string;
  label: string;
  spoken: string;
};

export type RuleDefinition = {
  id: RuleId;
  label: string;
  prompt: string;
  description: string;
  options: RuleOption[];
  defaultValue: string;
};

export const RULE_MANIFEST: Record<RuleId, RuleDefinition> = {
  doctor_self_save: {
    id: "doctor_self_save",
    label: "Doctor self-save",
    prompt: "Can the Doctor save themselves?",
    description: "Decides if the Doctor can be their own patient.",
    defaultValue: "not_allowed",
    options: [
      { value: "not_allowed", label: "Not allowed", spoken: "the Doctor cannot save themselves" },
      { value: "allowed", label: "Allowed", spoken: "the Doctor can save themselves" },
    ],
  },
  consecutive_saves: {
    id: "consecutive_saves",
    label: "Consecutive saves",
    prompt: "Can the Doctor protect the same person two nights in a row?",
    description: "Prevents one player from getting permanent bodyguard service.",
    defaultValue: "not_allowed",
    options: [
      { value: "not_allowed", label: "Not allowed", spoken: "the Doctor cannot protect the same person two nights in a row" },
      { value: "allowed", label: "Allowed", spoken: "the Doctor may protect the same person consecutively" },
    ],
  },
  role_reveal: {
    id: "role_reveal",
    label: "Eliminated roles",
    prompt: "Are eliminated roles revealed?",
    description: "Says whether the table sees the truth after an elimination.",
    defaultValue: "revealed",
    options: [
      { value: "revealed", label: "Revealed", spoken: "eliminated roles are revealed" },
      { value: "hidden", label: "Hidden", spoken: "eliminated roles stay hidden" },
    ],
  },
  dead_players: {
    id: "dead_players",
    label: "Dead players",
    prompt: "Can dead players talk?",
    description: "Controls whether the afterlife can keep lobbying.",
    defaultValue: "silent",
    options: [
      { value: "silent", label: "Silent", spoken: "dead players stay silent" },
      { value: "last_words", label: "Last words", spoken: "dead players get a brief last sentence" },
    ],
  },
  tie_vote: {
    id: "tie_vote",
    label: "Tied votes",
    prompt: "What happens on a tied vote?",
    description: "Settles the classic two-suspects, zero-consensus disaster.",
    defaultValue: "revote",
    options: [
      { value: "revote", label: "Re-vote", spoken: "tied votes go to a runoff" },
      { value: "no_elimination", label: "No elimination", spoken: "tied votes mean nobody is eliminated" },
    ],
  },
  first_night: {
    id: "first_night",
    label: "First night",
    prompt: "Does the first night run full actions?",
    description: "Chooses between a warm-up night and immediate chaos.",
    defaultValue: "introductions_only",
    options: [
      { value: "introductions_only", label: "Introductions only", spoken: "the first night is introductions only" },
      { value: "full_actions", label: "Full actions", spoken: "the first night runs full actions" },
    ],
  },
};

export const RULE_LIST = Object.values(RULE_MANIFEST);

export function defaultHouseRules(): HouseRules {
  return {
    doctor_self_save: "not_allowed",
    consecutive_saves: "not_allowed",
    role_reveal: "revealed",
    dead_players: "silent",
    tie_vote: "revote",
    first_night: "introductions_only",
  };
}

export function isRuleId(value: string): value is RuleId {
  return value in RULE_MANIFEST;
}

export function optionLabel(ruleId: RuleId, value: string): string {
  return RULE_MANIFEST[ruleId].options.find((option) => option.value === value)?.label ?? value;
}

export function spokenRule(ruleId: RuleId, value: string): string {
  return RULE_MANIFEST[ruleId].options.find((option) => option.value === value)?.spoken ?? value;
}

export type SlideDefinition = {
  id: SlideId;
  number: number;
  title: string;
  kicker: string;
  summary: string;
};

export const SLIDE_MANIFEST: SlideDefinition[] = [
  {
    id: "overview",
    number: 1,
    title: "Someone Is Lying Already",
    kicker: "Overview",
    summary: "Mafia versus Town. Night hides the kill and special actions; day is discussion plus a vote. Town wins by clearing Mafia; Mafia wins by matching or outnumbering Town.",
  },
  {
    id: "roles",
    number: 2,
    title: "The Usual Suspects",
    kicker: "Roles",
    summary: "Moderator runs the game. Mafia kill at night. Villagers vote. Doctor protects. Detective investigates. Doctor and Detective are Town.",
  },
  {
    id: "night_phase",
    number: 3,
    title: "Night Shift",
    kicker: "Night",
    summary: "Eyes closed. Mafia choose a kill, Doctor saves one player, Detective checks one player, then everyone wakes. The Moderator never reveals private night information.",
  },
  {
    id: "day_phase",
    number: 4,
    title: "The Public Trial",
    kicker: "Day",
    summary: "Announce the night result, discuss, accuse, vote, eliminate, then check whether Town or Mafia has already won.",
  },
  {
    id: "rule_disputes",
    number: 5,
    title: "The Rules Everyone Fights About",
    kicker: "Variants",
    summary: "House variants: Doctor self-save, consecutive saves, role reveals, dead-player talk, tied votes, and whether night one is introductions or full actions.",
  },
  {
    id: "agreement",
    number: 6,
    title: "Friendship Preservation Agreement",
    kicker: "House rules",
    summary: "The only editable slide. Record this group's house rules, then download them before anyone remembers a different version.",
  },
];

export function slideById(id: SlideId): SlideDefinition {
  const slide = SLIDE_MANIFEST.find((item) => item.id === id);
  if (!slide) {
    throw new Error(`Unknown slide: ${id}`);
  }
  return slide;
}

export function isSlideId(value: string): value is SlideId {
  return SLIDE_MANIFEST.some((slide) => slide.id === value);
}
