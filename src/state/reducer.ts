import { defaultHouseRules } from "../content/manifest";
import type { ProductAction, ProductState, SlideId } from "./types";

export function createInitialState(slideId: SlideId = "overview"): ProductState {
  return {
    currentSlideId: slideId,
    houseRules: defaultHouseRules(),
    rulesRevision: 1,
    processedCallIds: [],
    turnGeneration: 0,
    lastChangedRules: [],
    lastNavigationSource: null,
    downloadNotice: "idle",
  };
}

export function productReducer(state: ProductState, action: ProductAction): ProductState {
  switch (action.type) {
    case "SHOW_SLIDE":
      if (state.currentSlideId === action.slideId) {
        return { ...state, lastNavigationSource: action.source };
      }
      return {
        ...state,
        currentSlideId: action.slideId,
        lastNavigationSource: action.source,
        lastChangedRules: action.slideId === "agreement" ? state.lastChangedRules : [],
      };
    case "APPLY_RULES":
      return {
        ...state,
        houseRules: action.rules,
        rulesRevision: state.rulesRevision + 1,
        currentSlideId: "agreement",
        lastChangedRules: action.changedRules,
        lastNavigationSource: "tool",
        downloadNotice: "idle",
      };
    case "SET_DOWNLOAD_NOTICE":
      return { ...state, downloadNotice: action.notice, currentSlideId: "agreement" };
    case "MARK_CALL":
      if (state.processedCallIds.includes(action.callId)) {
        return state;
      }
      return {
        ...state,
        processedCallIds: [...state.processedCallIds.slice(-49), action.callId],
      };
    case "INTERRUPT_TURN":
      return { ...state, turnGeneration: state.turnGeneration + 1 };
    case "RESET_SESSION":
      return createInitialState(state.currentSlideId);
    default:
      return state;
  }
}
