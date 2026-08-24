import { isRuleId, isSlideId, RULE_MANIFEST, spokenRule } from "../content/manifest";
import type {
  HouseRules,
  ProductState,
  RuleChange,
  RuleId,
  SlideId,
  ToolName,
  ToolResult,
} from "./types";

export type ToolHandlerContext = {
  state: ProductState;
  generation: number;
  callId?: string;
  download: () => Promise<{ ok: boolean; code: "DOWNLOADED" | "DOWNLOAD_BLOCKED" | "DOWNLOAD_FAILED" }>;
};

export type ToolExecution = {
  nextState: ProductState;
  result: ToolResult;
  ignore: boolean;
};

function snapshot(state: ProductState, extra: Partial<ToolResult> & { ok: boolean; code: string; tool: ToolName; message: string }): ToolResult {
  return {
    currentSlideId: extra.currentSlideId ?? state.currentSlideId,
    revision: extra.revision ?? state.rulesRevision,
    rules: extra.rules ?? state.houseRules,
    ...extra,
  };
}

export function parseToolArguments(raw: unknown): Record<string, unknown> {
  if (raw == null) return {};
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

export function functionPayload(fn: { arguments?: string; input?: string }): Record<string, unknown> {
  return parseToolArguments(fn.arguments ?? fn.input ?? "{}");
}

function alreadyProcessed(state: ProductState, callId?: string): boolean {
  return Boolean(callId && state.processedCallIds.includes(callId));
}

function withCall(state: ProductState, callId?: string): ProductState {
  if (!callId || state.processedCallIds.includes(callId)) {
    return state;
  }
  return {
    ...state,
    processedCallIds: [...state.processedCallIds.slice(-49), callId],
  };
}

export function showSlide(state: ProductState, slideId: string): { nextState: ProductState; result: ToolResult } {
  if (!isSlideId(slideId)) {
    return {
      nextState: state,
      result: snapshot(state, {
        ok: false,
        code: "UNKNOWN_SLIDE",
        tool: "show_slide",
        message: "I can only open overview, roles, night_phase, day_phase, rule_disputes, or agreement.",
      }),
    };
  }

  const nextState: ProductState = {
    ...state,
    currentSlideId: slideId,
    lastNavigationSource: "voice",
    lastChangedRules: slideId === "agreement" ? state.lastChangedRules : [],
  };

  return {
    nextState,
    result: snapshot(nextState, {
      ok: true,
      code: slideId === state.currentSlideId ? "ALREADY_VISIBLE" : "NAVIGATED",
      tool: "show_slide",
      message: `Now showing ${slideId}.`,
    }),
  };
}

export function validateRuleChanges(changes: unknown): {
  ok: true;
  updates: RuleChange[];
} | {
  ok: false;
  invalidChange: { ruleId: string; value: string };
  allowedValues?: string[];
  message: string;
} {
  if (!Array.isArray(changes) || changes.length === 0) {
    return { ok: false, invalidChange: { ruleId: "", value: "" }, message: "Send at least one rule change." };
  }

  const seen = new Set<string>();
  const updates: RuleChange[] = [];

  for (const item of changes) {
    if (!item || typeof item !== "object") {
      return { ok: false, invalidChange: { ruleId: "", value: "" }, message: "Each change needs a ruleId and value." };
    }
    const record = item as { ruleId?: unknown; value?: unknown; option?: unknown };
    const ruleId = String(record.ruleId ?? "");
    const value = String(record.value ?? record.option ?? "");

    if (!isRuleId(ruleId)) {
      return {
        ok: false,
        invalidChange: { ruleId, value },
        message: "Only agreement rules can be edited. Slides 1 through 5 stay as written.",
      };
    }
    if (seen.has(ruleId)) {
      return {
        ok: false,
        invalidChange: { ruleId, value },
        allowedValues: RULE_MANIFEST[ruleId].options.map((option) => option.value),
        message: "Do not send the same rule twice in one batch.",
      };
    }
    const allowed = RULE_MANIFEST[ruleId].options.map((option) => option.value);
    if (!allowed.includes(value)) {
      return {
        ok: false,
        invalidChange: { ruleId, value },
        allowedValues: allowed,
        message: `${RULE_MANIFEST[ruleId].label} only accepts ${allowed.join(" or ")}.`,
      };
    }
    seen.add(ruleId);
    updates.push({ ruleId, value });
  }

  return { ok: true, updates };
}

export function updateHouseRules(state: ProductState, changes: unknown): { nextState: ProductState; result: ToolResult } {
  const validated = validateRuleChanges(changes);
  if (!validated.ok) {
    return {
      nextState: state,
      result: snapshot(state, {
        ok: false,
        code: "INVALID_RULE_VALUE",
        tool: "update_house_rules",
        invalidChange: validated.invalidChange,
        allowedValues: validated.allowedValues,
        message: validated.message,
      }),
    };
  }

  const nextRules: HouseRules = { ...state.houseRules };
  const changedRules: RuleId[] = [];
  for (const change of validated.updates) {
    (nextRules as Record<RuleId, string>)[change.ruleId] = change.value;
    changedRules.push(change.ruleId);
  }

  const nextState: ProductState = {
    ...state,
    houseRules: nextRules,
    rulesRevision: state.rulesRevision + 1,
    currentSlideId: "agreement",
    lastChangedRules: changedRules,
    lastNavigationSource: "tool",
    downloadNotice: "idle",
  };

  const spoken = changedRules.map((ruleId) => spokenRule(ruleId, nextRules[ruleId])).join("; ");

  return {
    nextState,
    result: snapshot(nextState, {
      ok: true,
      code: "UPDATED",
      tool: "update_house_rules",
      changedRules,
      message: `Agreement updated: ${spoken}.`,
    }),
  };
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  context: ToolHandlerContext,
): Promise<ToolExecution> {
  const staleNavigation = context.generation !== context.state.turnGeneration && name === "show_slide";
  if (staleNavigation) {
    return {
      nextState: context.state,
      ignore: true,
      result: snapshot(context.state, {
        ok: false,
        code: "STALE_TURN",
        tool: "show_slide",
        message: "Ignored a navigation call from an interrupted turn.",
      }),
    };
  }

  if (alreadyProcessed(context.state, context.callId) && name !== "download_agreement_pdf") {
    return {
      nextState: context.state,
      ignore: false,
      result: snapshot(context.state, {
        ok: true,
        code: "IDEMPOTENT",
        tool: name as ToolName,
        message: "This update was already applied.",
      }),
    };
  }

  if (name === "show_slide") {
    const executed = showSlide(context.state, String(args.slideId ?? ""));
    return { ...executed, nextState: withCall(executed.nextState, context.callId), ignore: false };
  }

  if (name === "update_house_rules") {
    const executed = updateHouseRules(context.state, args.changes);
    return { ...executed, nextState: withCall(executed.nextState, context.callId), ignore: false };
  }

  if (name === "download_agreement_pdf") {
    const download = await context.download();
    const nextState: ProductState = {
      ...withCall(context.state, context.callId),
      currentSlideId: "agreement",
      downloadNotice: download.code === "DOWNLOADED" ? "ready" : "blocked",
      lastNavigationSource: "tool",
    };
    return {
      nextState,
      ignore: false,
      result: snapshot(nextState, {
        ok: download.ok,
        code: download.code,
        tool: "download_agreement_pdf",
        message:
          download.code === "DOWNLOADED"
            ? "The current agreement PDF is downloading."
            : "The PDF is ready, but the browser needs a click on Download PDF.",
      }),
    };
  }

  return {
    nextState: context.state,
    ignore: false,
    result: snapshot(context.state, {
      ok: false,
      code: "UNKNOWN_TOOL",
      tool: "show_slide",
      message: "That action is not available.",
    }),
  };
}

export function neighboringSlide(current: SlideId, direction: -1 | 1): SlideId {
  const order: SlideId[] = [
    "overview",
    "roles",
    "night_phase",
    "day_phase",
    "rule_disputes",
    "agreement",
  ];
  const index = order.indexOf(current);
  return order[Math.min(order.length - 1, Math.max(0, index + direction))];
}
