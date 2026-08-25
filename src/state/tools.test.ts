import { describe, expect, it } from "vitest";
import { createInitialState, productReducer } from "../state/reducer";
import { editAgreementRules, executeTool, showSlide } from "../state/tools";

describe("guided tour state", () => {
  it("resumes the narrated slide after an interruption", () => {
    let state = createInitialState();
    state = productReducer(state, { type: "START_TOUR", restart: true });
    state = productReducer(state, { type: "ADVANCE_TOUR" });
    state = productReducer(state, { type: "PAUSE_TOUR" });
    state = productReducer(state, { type: "SHOW_SLIDE", slideId: "rule_disputes" });
    state = productReducer(state, { type: "AWAIT_TOUR_RESUME" });
    state = productReducer(state, { type: "START_TOUR" });

    expect(state.tourPhase).toBe("presenting");
    expect(state.currentSlideId).toBe("roles");
    expect(state.tourIndex).toBe(1);
  });
});

describe("agreement rules", () => {
  it("rejects malformed text without mutation", () => {
    const state = createInitialState();
    const result = editAgreementRules(state, {
      operation: "replace_rule",
      ruleId: "tied-votes-revote",
      title: "Tied Votes Revote",
      body: "Nope.",
    });
    expect(result.result.ok).toBe(false);
    expect(result.nextState.agreementRules).toEqual(state.agreementRules);
    expect(result.nextState.rulesRevision).toBe(1);
  });

  it("replaces a rule matched by spoken title", () => {
    const result = editAgreementRules(createInitialState("overview"), {
      operation: "replace_rule",
      ruleId: "Doctor Self Save",
      title: "Doctor Self Save",
      body: "the Doctor may protect themselves once during the game",
    });
    expect(result.result.ok).toBe(true);
    expect(result.nextState.agreementRules[0].id).toBe("doctor-self-save");
    expect(result.nextState.agreementRules[0].body).toBe("The Doctor may protect themselves once during the game.");
  });

  it("strips markdown stars from a spoken title", () => {
    const result = editAgreementRules(createInitialState("overview"), {
      operation: "replace_rule",
      ruleId: "Doctor Self Save",
      title: "**Doctor Self Save**",
      body: "the Doctor may protect themselves once during the game",
    });
    expect(result.result.ok).toBe(true);
    expect(result.nextState.agreementRules[0].title).toBe("Doctor Self Save");
    expect(result.result.message).not.toMatch(/\*/);
  });

  it("keeps the current title when the user only changes the sentence", () => {
    const result = editAgreementRules(createInitialState("overview"), {
      ruleId: "the doctor self save",
      body: "the doctor can save themselves at night",
    });
    expect(result.result.ok).toBe(true);
    expect(result.nextState.agreementRules[0].title).toBe("Doctor Self Save");
    expect(result.nextState.agreementRules[0].body).toBe("The doctor can save themselves at night.");
  });

  it("replaces a rule and opens the agreement", () => {
    const state = createInitialState("overview");
    const result = editAgreementRules(state, {
      operation: "replace_rule",
      ruleId: "doctor-self-save",
      title: "Doctor Saves Self",
      body: "The Doctor may protect themselves once during the game.",
    });
    expect(result.result.ok).toBe(true);
    expect(result.nextState.currentSlideId).toBe("agreement");
    expect(result.nextState.agreementRules[0].body).toContain("may protect themselves");
    expect(result.nextState.rulesRevision).toBe(2);
  });

  it("caps additions at six rules", () => {
    const result = editAgreementRules(createInitialState(), {
      operation: "add_rule",
      title: "No Phones Allowed",
      body: "Players keep phones off the table during the game.",
    });
    expect(result.result.ok).toBe(false);
  });

  it("is idempotent for duplicate call ids", async () => {
    const state = createInitialState();
    const first = await executeTool("edit_agreement_rules", {
      operation: "delete_rule",
      ruleId: "doctor-self-save",
    }, {
      state,
      generation: 0,
      callId: "call-1",
      download: async () => ({ ok: true, code: "DOWNLOADED" }),
    });
    const second = await executeTool("edit_agreement_rules", {
      operation: "delete_rule",
      ruleId: "doctor-self-save",
    }, {
      state: first.nextState,
      generation: 0,
      callId: "call-1",
      download: async () => ({ ok: true, code: "DOWNLOADED" }),
    });
    expect(second.result.code).toBe("IDEMPOTENT");
    expect(second.nextState.agreementRules).toHaveLength(5);
  });

  it("ignores stale navigation after interruption", async () => {
    const state = { ...createInitialState("roles"), turnGeneration: 2 };
    const result = await executeTool("show_slide", { slideId: "night_phase" }, {
      state,
      generation: 1,
      download: async () => ({ ok: true, code: "DOWNLOADED" }),
    });
    expect(result.ignore).toBe(true);
    expect(result.nextState.currentSlideId).toBe("roles");
  });

  it("treats current-slide navigation as success", () => {
    const state = createInitialState("roles");
    const result = showSlide(state, "roles");
    expect(result.result.ok).toBe(true);
    expect(result.result.code).toBe("ALREADY_VISIBLE");
  });

  it("does not delete the final remaining rule", () => {
    const state = { ...createInitialState(), agreementRules: [createInitialState().agreementRules[0]] };
    const result = editAgreementRules(state, { operation: "delete_rule", ruleId: "doctor-self-save" });
    expect(result.result.ok).toBe(false);
  });
});

describe("reducer", () => {
  it("increments revision once per agreement update", () => {
    const next = productReducer(createInitialState(), {
      type: "APPLY_AGREEMENT_RULES",
      rules: createInitialState().agreementRules.slice(0, 5),
      changedRuleIds: ["doctor-self-save"],
    });
    expect(next.rulesRevision).toBe(2);
    expect(next.currentSlideId).toBe("agreement");
  });
});
