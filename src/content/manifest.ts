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
    description: "Whether the Doctor may choose themselves as the night protect.",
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
    description: "Whether the Doctor may guard the same player on consecutive nights.",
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
    description: "Whether the table learns a player's role when they leave.",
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
    description: "How much eliminated players may still speak.",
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
    description: "How daytime ties are resolved.",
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
    description: "Whether night one is introductions only or a full round of abilities.",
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
    kicker: "The game",
    summary: "Mafia versus the town. Nights hide the knives; days put them on the table. One team wipes the other out.",
  },
  {
    id: "roles",
    number: 2,
    title: "The Usual Suspects",
    kicker: "The table",
    summary: "Moderator, Mafia, villagers, Doctor, and Detective. Everyone has a job. Almost nobody admits it.",
  },
  {
    id: "night_phase",
    number: 3,
    title: "Night Shift",
    kicker: "Eyes closed",
    summary: "Mafia picks a target, the Doctor protects someone, the Detective investigates, and the moderator keeps the secrets.",
  },
  {
    id: "day_phase",
    number: 4,
    title: "The Public Trial",
    kicker: "Eyes open",
    summary: "The night outcome is announced, people argue, a vote happens, and someone usually leaves the table.",
  },
  {
    id: "rule_disputes",
    number: 5,
    title: "The Rules Everyone Fights About",
    kicker: "Variants",
    summary: "Doctor self-saves, consecutive protects, role reveals, dead-player talk, tied votes, and the first night.",
  },
  {
    id: "agreement",
    number: 6,
    title: "Friendship Preservation Agreement",
    kicker: "House rules",
    summary: "The only editable slide. Record what this group actually plays, then download it before anyone 'remembers' a different version.",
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
