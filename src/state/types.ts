export const SLIDE_IDS = [
  "overview",
  "roles",
  "night_phase",
  "day_phase",
  "rule_disputes",
  "agreement",
] as const;

export type SlideId = (typeof SLIDE_IDS)[number];

export const RULE_IDS = [
  "doctor_self_save",
  "consecutive_saves",
  "role_reveal",
  "dead_players",
  "tie_vote",
  "first_night",
] as const;

export type RuleId = (typeof RULE_IDS)[number];

export type HouseRules = {
  doctor_self_save: "not_allowed" | "allowed";
  consecutive_saves: "allowed" | "not_allowed";
  role_reveal: "revealed" | "hidden";
  dead_players: "silent" | "last_words";
  tie_vote: "revote" | "no_elimination";
  first_night: "introductions_only" | "full_actions";
};

export type RuleChange = {
  ruleId: RuleId;
  value: string;
};

export type ProductState = {
  currentSlideId: SlideId;
  houseRules: HouseRules;
  rulesRevision: number;
  processedCallIds: string[];
  turnGeneration: number;
  lastChangedRules: RuleId[];
  lastNavigationSource: "voice" | "manual" | "tool" | null;
  downloadNotice: "idle" | "ready" | "blocked";
};

export type VoiceUiStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "interrupted"
  | "reconnecting"
  | "error";

export type ToolName = "show_slide" | "update_house_rules" | "download_agreement_pdf";

export type ToolResult = {
  ok: boolean;
  code: string;
  tool: ToolName;
  currentSlideId: SlideId;
  revision: number;
  rules: HouseRules;
  changedRules?: RuleId[];
  invalidChange?: { ruleId: string; value: string };
  allowedValues?: string[];
  message: string;
};

export type ProductAction =
  | { type: "SHOW_SLIDE"; slideId: SlideId; source: ProductState["lastNavigationSource"] }
  | { type: "APPLY_RULES"; rules: HouseRules; changedRules: RuleId[] }
  | { type: "SET_DOWNLOAD_NOTICE"; notice: ProductState["downloadNotice"] }
  | { type: "MARK_CALL"; callId: string }
  | { type: "INTERRUPT_TURN" }
  | { type: "RESET_SESSION" };
