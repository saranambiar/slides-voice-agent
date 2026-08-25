import type { AgreementRule, SlideId } from "../state/types";

export const MAX_AGREEMENT_RULES = 6;

export function defaultAgreementRules(): AgreementRule[] {
  return [
    { id: "doctor-self-save", title: "Doctor Self Save", body: "The Doctor may not protect themselves at night." },
    { id: "repeat-doctor-save", title: "Repeat Doctor Save", body: "The Doctor may not protect the same player on consecutive nights." },
    { id: "reveal-eliminated-roles", title: "Reveal Eliminated Roles", body: "The Moderator reveals an eliminated player's role after the vote." },
    { id: "dead-players-silent", title: "Dead Players Silent", body: "Eliminated players stay silent until the game ends." },
    { id: "tied-votes-revote", title: "Tied Votes Revote", body: "A tied vote triggers one final runoff vote between the tied players." },
    { id: "first-night-introductions", title: "First Night Introductions", body: "The first night introduces roles and skips all game actions." },
  ];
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
