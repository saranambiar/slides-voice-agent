import { isSlideId, MAX_AGREEMENT_RULES } from "../content/manifest";
import { stripSpeakMarkdown } from "../text/speakable";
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
    message: stripSpeakMarkdown(extra.message),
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

const RULE_STOP_WORDS = new Set([
  "the", "and", "for", "rule", "rules", "house", "that", "this", "want", "please",
  "change", "make", "edit", "our", "last", "slide", "into", "from", "with",
]);

function normalizeRuleKey(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function ruleTokens(value: string): string[] {
  return normalizeRuleKey(value)
    .split(" ")
    .filter((word) => word.length > 2 && !RULE_STOP_WORDS.has(word));
}

function findRuleIndex(rules: AgreementRule[], ruleId: string, title?: unknown): number {
  const rawId = String(ruleId ?? "").trim();
  const spokenTitle = String(title ?? "").trim();
  if (rawId) {
    const byId = rules.findIndex((rule) => rule.id === rawId);
    if (byId >= 0) return byId;
    const spoken = normalizeRuleKey(rawId);
    const bySpoken = rules.findIndex(
      (rule) => normalizeRuleKey(rule.id) === spoken || normalizeRuleKey(rule.title) === spoken,
    );
    if (bySpoken >= 0) return bySpoken;
  }

  const phrase = normalizeRuleKey([rawId, spokenTitle].filter(Boolean).join(" "));
  if (phrase) {
    const substringHits = rules.flatMap((rule, index) => {
      const titleKey = normalizeRuleKey(rule.title);
      return titleKey.includes(phrase) || phrase.includes(titleKey) ? [index] : [];
    });
    if (substringHits.length === 1) return substringHits[0];
  }

  const query = ruleTokens(`${rawId} ${spokenTitle}`);
  if (!query.length) return -1;

  const scored = rules.map((rule, index) => {
    const hay = ruleTokens(`${rule.id} ${rule.title}`);
    const hits = query.filter((word) => hay.some((item) => item === word || item.includes(word) || word.includes(item))).length;
    return { index, hits };
  });
  scored.sort((left, right) => right.hits - left.hits);
  if (scored[0].hits === 0) return -1;
  if (scored.length > 1 && scored[0].hits === scored[1].hits) return -1;
  return scored[0].index;
}

function cleanRuleBody(body: unknown): string {
  let cleanBody = stripSpeakMarkdown(String(body ?? "")).replace(/^["']|["']$/g, "");
  if (cleanBody && /^[a-z]/.test(cleanBody)) {
    cleanBody = `${cleanBody[0].toUpperCase()}${cleanBody.slice(1)}`;
  }
  if (cleanBody && !/[.!?]$/.test(cleanBody)) {
    cleanBody += ".";
  }
  return cleanBody;
}

function validateTitle(title: unknown): { ok: true; title: string } | { ok: false } {
  const cleanTitle = stripSpeakMarkdown(String(title ?? ""));
  const words = cleanTitle.split(" ").filter(Boolean);
  if (words.length < 2 || words.length > 6 || !/^[A-Za-z][A-Za-z' -]*$/.test(cleanTitle)) {
    return { ok: false };
  }
  return { ok: true, title: cleanTitle };
}

function validateBody(body: unknown): { ok: true; body: string } | { ok: false; message: string } {
  const cleanBody = cleanRuleBody(body);
  if (
    cleanBody.length < 8
    || cleanBody.length > 220
    || !/^[A-Z].*[.!?]$/.test(cleanBody)
    || /[.!?].+\S/.test(cleanBody.slice(0, -1))
  ) {
    return { ok: false, message: "A rule body must be one concise sentence." };
  }
  return { ok: true, body: cleanBody };
}

export function editAgreementRules(
  state: ProductState,
  raw: Record<string, unknown>,
): { nextState: ProductState; result: ToolResult } {
  const existing = state.agreementRules;
  const spokenRef = String(raw.rule ?? raw.ruleId ?? "");
  const targetIndex = findRuleIndex(existing, spokenRef, raw.title);
  const ruleId = targetIndex >= 0 ? existing[targetIndex].id : String(raw.ruleId ?? "");
  let operation = String(raw.operation ?? (targetIndex >= 0 ? "replace_rule" : "add_rule")) as AgreementOperation;
  if (operation === "add_rule" && existing.length >= MAX_AGREEMENT_RULES && targetIndex >= 0) {
    operation = "replace_rule";
  }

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
    const validBody = validateBody(raw.body);
    if (!validBody.ok) return invalidAgreementEdit(state, validBody.message);
    const namedTitle = validateTitle(raw.title);
    const title = namedTitle.ok
      ? namedTitle.title
      : operation === "replace_rule" && targetIndex >= 0
        ? existing[targetIndex].title
        : "";
    if (!title) return invalidAgreementEdit(state, "A rule title must be two to six plain-English words.");
    const duplicate = existing.some((rule) => rule.title.toLowerCase() === title.toLowerCase() && rule.id !== ruleId);
    if (duplicate) return invalidAgreementEdit(state, "Each agreement rule needs a distinct title.");
    const nextRule: AgreementRule = {
      id: operation === "add_rule" ? `${title.toLowerCase().replace(/[^a-z]+/g, "-")}-${Date.now()}` : ruleId,
      title,
      body: validBody.body,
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

  if (name === "control_guided_tour") {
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

  if (name === "request_fullscreen") {
    const mode = String(args.mode ?? "enter");
    return {
      nextState: withCall(context.state, context.callId),
      ignore: false,
      result: snapshot(context.state, {
        ok: true,
        code: "REQUESTED",
        tool: name,
        message: mode === "exit"
          ? "Fullscreen exit requested."
          : "Tell them to click Present at the top right. There is no other confirm button.",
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
