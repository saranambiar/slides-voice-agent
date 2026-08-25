import { isSlideId, MAX_AGREEMENT_RULES } from "../content/manifest";
import type {
  AgreementRule,
  ProductState,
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
    rules: extra.rules ?? state.agreementRules,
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
    lastChangedRuleIds: slideId === "agreement" ? state.lastChangedRuleIds : [],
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

type AgreementOperation = "replace_rule" | "add_rule" | "delete_rule";

function normalizeRuleKey(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function findRuleIndex(rules: AgreementRule[], ruleId: string, title?: unknown): number {
  const rawId = String(ruleId ?? "").trim();
  if (rawId) {
    const byId = rules.findIndex((rule) => rule.id === rawId);
    if (byId >= 0) return byId;
    const spoken = normalizeRuleKey(rawId);
    const bySpoken = rules.findIndex(
      (rule) => normalizeRuleKey(rule.id) === spoken || normalizeRuleKey(rule.title) === spoken,
    );
    if (bySpoken >= 0) return bySpoken;
  }
  const titleKey = normalizeRuleKey(String(title ?? ""));
  if (!titleKey) return -1;
  return rules.findIndex((rule) => normalizeRuleKey(rule.title) === titleKey);
}

function validateRule(title: unknown, body: unknown): { ok: true; title: string; body: string } | { ok: false; message: string } {
  const cleanTitle = String(title ?? "").trim().replace(/\s+/g, " ");
  let cleanBody = String(body ?? "").trim().replace(/\s+/g, " ").replace(/^["']|["']$/g, "");
  if (cleanBody && /^[a-z]/.test(cleanBody)) {
    cleanBody = `${cleanBody[0].toUpperCase()}${cleanBody.slice(1)}`;
  }
  if (cleanBody && !/[.!?]$/.test(cleanBody)) {
    cleanBody += ".";
  }
  if (cleanTitle.split(" ").length !== 3 || !/^[A-Za-z][A-Za-z' -]*$/.test(cleanTitle)) {
    return { ok: false, message: "A rule title must be exactly three plain-English words." };
  }
  if (
    cleanBody.length < 10
    || cleanBody.length > 220
    || !/^[A-Z].*[.!?]$/.test(cleanBody)
    || /[.!?].+\S/.test(cleanBody.slice(0, -1))
  ) {
    return { ok: false, message: "A rule body must be one concise sentence." };
  }
  if (!/\b(mafia|town|villager|doctor|detective|moderator|night|day|vote|role|player|eliminat|kill|talk|speak|phone|table|discussion|accus|game|house|save|protect|silent|dead|introduc|runoff|tie|agreement)\b/i.test(`${cleanTitle} ${cleanBody}`)) {
    return { ok: false, message: "Agreement rules must govern this Mafia game or table behavior." };
  }
  return { ok: true, title: cleanTitle, body: cleanBody };
}

export function editAgreementRules(
  state: ProductState,
  raw: Record<string, unknown>,
): { nextState: ProductState; result: ToolResult } {
  const operation = String(raw.operation ?? "") as AgreementOperation;
  const existing = state.agreementRules;
  const targetIndex = findRuleIndex(existing, String(raw.ruleId ?? ""), raw.title);
  const ruleId = targetIndex >= 0 ? existing[targetIndex].id : String(raw.ruleId ?? "");

  if (!["replace_rule", "add_rule", "delete_rule"].includes(operation)) {
    return invalidAgreementEdit(state, "Use replace_rule, add_rule, or delete_rule.");
  }
  if (operation !== "add_rule" && targetIndex < 0) {
    return invalidAgreementEdit(state, "That rule is not in the current agreement.");
  }
  if (operation === "delete_rule" && existing.length <= 1) {
    return invalidAgreementEdit(state, "Keep at least one house rule in the agreement.");
  }
  if (operation === "add_rule" && existing.length >= MAX_AGREEMENT_RULES) {
    return invalidAgreementEdit(state, `The agreement already has its maximum of ${MAX_AGREEMENT_RULES} rules.`);
  }

  let rules: AgreementRule[];
  let changedRuleIds: string[];
  if (operation === "delete_rule") {
    rules = existing.filter((rule) => rule.id !== ruleId);
    changedRuleIds = [ruleId];
  } else {
    const valid = validateRule(raw.title, raw.body);
    if (!valid.ok) return invalidAgreementEdit(state, valid.message);
    const duplicate = existing.some((rule) => rule.title.toLowerCase() === valid.title.toLowerCase() && rule.id !== ruleId);
    if (duplicate) return invalidAgreementEdit(state, "Each agreement rule needs a distinct title.");
    const nextRule: AgreementRule = {
      id: operation === "add_rule" ? `${valid.title.toLowerCase().replace(/[^a-z]+/g, "-")}-${Date.now()}` : ruleId,
      title: valid.title,
      body: valid.body,
    };
    rules = operation === "add_rule"
      ? [...existing, nextRule]
      : existing.map((rule) => (rule.id === ruleId ? nextRule : rule));
    changedRuleIds = [nextRule.id];
  }
  const nextState = {
    ...state,
    agreementRules: rules,
    rulesRevision: state.rulesRevision + 1,
    currentSlideId: "agreement" as const,
    lastChangedRuleIds: changedRuleIds,
  };
  return {
    nextState,
    result: snapshot(nextState, {
      ok: true,
      code: operation === "delete_rule" ? "DELETED" : "UPDATED",
      tool: "edit_agreement_rules",
      changedRuleIds,
      message: operation === "delete_rule"
        ? "The selected agreement rule was removed."
        : `${rules.find((rule) => rule.id === changedRuleIds[0])?.body ?? "Agreement updated."}`,
    }),
  };
}

function invalidAgreementEdit(state: ProductState, message: string): { nextState: ProductState; result: ToolResult } {
  return {
    nextState: state,
    result: snapshot(state, { ok: false, code: "INVALID_AGREEMENT_EDIT", tool: "edit_agreement_rules", message }),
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

  if (name === "edit_agreement_rules") {
    const executed = editAgreementRules(context.state, args);
    return { ...executed, nextState: withCall(executed.nextState, context.callId), ignore: false };
  }

  if (name === "download_agreement_pdf") {
    const download = await context.download();
    const nextState: ProductState = {
      ...withCall(context.state, context.callId),
      currentSlideId: "agreement",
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
            : "The PDF could not be created from the current agreement.",
      }),
    };
  }

  if (name === "control_guided_tour" || name === "request_fullscreen") {
    return {
      nextState: withCall(context.state, context.callId),
      ignore: false,
      result: snapshot(context.state, {
        ok: true,
        code: "REQUESTED",
        tool: name,
        message: "Presentation control request received.",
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
