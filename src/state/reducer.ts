import { defaultAgreementRules } from "../content/manifest";
import type { ProductAction, ProductState, SlideId } from "./types";

export function createInitialState(slideId: SlideId = "overview"): ProductState {
  return {
    currentSlideId: slideId,
    agreementRules: defaultAgreementRules(),
    rulesRevision: 1,
    processedCallIds: [],
    turnGeneration: 0,
    lastChangedRuleIds: [],
    downloadNotice: "idle",
    tourPhase: "awaiting_start",
    tourIndex: 0,
  };
}

export function productReducer(state: ProductState, action: ProductAction): ProductState {
  switch (action.type) {
    case "SHOW_SLIDE":
      if (state.currentSlideId === action.slideId) {
        return state;
      }
      return {
        ...state,
        currentSlideId: action.slideId,
        lastChangedRuleIds: action.slideId === "agreement" ? state.lastChangedRuleIds : [],
      };
    case "APPLY_AGREEMENT_RULES":
      return {
        ...state,
        agreementRules: action.rules,
        rulesRevision: state.rulesRevision + 1,
        currentSlideId: "agreement",
        lastChangedRuleIds: action.changedRuleIds,
        downloadNotice: "idle",
      };
    case "SET_DOWNLOAD_NOTICE":
      return { ...state, downloadNotice: action.notice, currentSlideId: "agreement" };
    case "START_TOUR":
      {
        const slides: SlideId[] = ["overview", "roles", "night_phase", "day_phase", "rule_disputes", "agreement"];
        const tourIndex = action.restart ? 0 : state.tourIndex;
      return {
        ...state,
        currentSlideId: slides[tourIndex],
        tourIndex,
        tourPhase: "presenting",
      };
      }
    case "ADVANCE_TOUR": {
      const nextIndex = state.tourIndex + 1;
      const slides: SlideId[] = ["overview", "roles", "night_phase", "day_phase", "rule_disputes", "agreement"];
      return nextIndex >= slides.length
        ? { ...state, tourPhase: "complete" }
        : { ...state, tourIndex: nextIndex, currentSlideId: slides[nextIndex], tourPhase: "presenting" };
    }
    case "PAUSE_TOUR":
      return state.tourPhase === "presenting" ? { ...state, tourPhase: "paused" } : state;
    case "AWAIT_TOUR_RESUME":
      return state.tourPhase === "paused" ? { ...state, tourPhase: "awaiting_resume" } : state;
    case "STOP_TOUR":
      return { ...state, tourPhase: "awaiting_start", tourIndex: 0 };
    case "INTERRUPT_TURN":
      return { ...state, turnGeneration: state.turnGeneration + 1 };
    case "REPLACE_STATE":
      return action.state;
    default:
      return state;
  }
}
