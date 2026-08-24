import { describe, expect, it } from "vitest";
import { createInitialState, productReducer } from "../state/reducer";
import { executeTool, showSlide, updateHouseRules, validateRuleChanges } from "../state/tools";

describe("house rules", () => {
  it("rejects invalid values without mutation", () => {
    const state = createInitialState();
    const result = updateHouseRules(state, [{ ruleId: "tie_vote", value: "arm_wrestling" }]);
    expect(result.result.ok).toBe(false);
    expect(result.nextState.houseRules).toEqual(state.houseRules);
    expect(result.nextState.rulesRevision).toBe(1);
  });

  it("applies an atomic batch and opens the agreement", () => {
    const state = createInitialState("overview");
    const result = updateHouseRules(state, [
      { ruleId: "doctor_self_save", value: "allowed" },
      { ruleId: "dead_players", value: "last_words" },
    ]);
    expect(result.result.ok).toBe(true);
    expect(result.nextState.currentSlideId).toBe("agreement");
    expect(result.nextState.houseRules.doctor_self_save).toBe("allowed");
    expect(result.nextState.houseRules.dead_players).toBe("last_words");
    expect(result.nextState.rulesRevision).toBe(2);
  });

  it("rejects mixed-validity batches entirely", () => {
    const validated = validateRuleChanges([
      { ruleId: "doctor_self_save", value: "allowed" },
      { ruleId: "tie_vote", value: "rock_paper_scissors" },
    ]);
    expect(validated.ok).toBe(false);
  });

  it("is idempotent for duplicate call ids", async () => {
    const state = createInitialState();
    const first = await executeTool("update_house_rules", { changes: [{ ruleId: "doctor_self_save", value: "allowed" }] }, {
      state,
      generation: 0,
      callId: "call-1",
      download: async () => ({ ok: true, code: "DOWNLOADED" }),
    });
    const second = await executeTool("update_house_rules", { changes: [{ ruleId: "doctor_self_save", value: "not_allowed" }] }, {
      state: first.nextState,
      generation: 0,
      callId: "call-1",
      download: async () => ({ ok: true, code: "DOWNLOADED" }),
    });
    expect(second.result.code).toBe("IDEMPOTENT");
    expect(second.nextState.houseRules.doctor_self_save).toBe("allowed");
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

  it("does not expose a mutation path for teaching slides", () => {
    const validated = validateRuleChanges([{ ruleId: "overview", value: "rewrite" }]);
    expect(validated.ok).toBe(false);
  });
});

describe("reducer", () => {
  it("increments revision once per apply", () => {
    const next = productReducer(createInitialState(), {
      type: "APPLY_RULES",
      rules: { ...createInitialState().houseRules, doctor_self_save: "allowed" },
      changedRules: ["doctor_self_save"],
    });
    expect(next.rulesRevision).toBe(2);
    expect(next.currentSlideId).toBe("agreement");
  });
});
