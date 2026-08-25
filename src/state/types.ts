export const SLIDE_IDS = [
  "overview",
  "roles",
  "night_phase",
  "day_phase",
  "rule_disputes",
  "agreement",
] as const;

export type SlideId = (typeof SLIDE_IDS)[number];

export type AgreementRule = {
  id: string;
  title: string;
  body: string;
};

export type TourPhase = "awaiting_start" | "presenting" | "paused" | "awaiting_resume" | "complete";

export type ProductState = {
  currentSlideId: SlideId;
  agreementRules: AgreementRule[];
  rulesRevision: number;
  processedCallIds: string[];
  turnGeneration: number;
  lastChangedRuleIds: string[];
  downloadNotice: "idle" | "ready" | "blocked";
  tourPhase: TourPhase;
  tourIndex: number;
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

export type ToolName =
  | "show_slide"
  | "update_house_rules"
  | "download_agreement_pdf"
  | "control_guided_tour"
  | "request_fullscreen"
  | "edit_agreement_rules";

export type ToolResult = {
  ok: boolean;
  code: string;
  tool: ToolName;
  currentSlideId: SlideId;
  revision: number;
  rules: AgreementRule[];
  changedRuleIds?: string[];
  message: string;
};

export type ProductAction =
  | { type: "SHOW_SLIDE"; slideId: SlideId }
  | { type: "APPLY_AGREEMENT_RULES"; rules: AgreementRule[]; changedRuleIds: string[] }
  | { type: "SET_DOWNLOAD_NOTICE"; notice: ProductState["downloadNotice"] }
  | { type: "START_TOUR"; restart?: boolean }
  | { type: "ADVANCE_TOUR" }
  | { type: "PAUSE_TOUR" }
  | { type: "AWAIT_TOUR_RESUME" }
  | { type: "STOP_TOUR" }
  | { type: "INTERRUPT_TURN" }
  | { type: "REPLACE_STATE"; state: ProductState };
