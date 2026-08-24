import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { AgentSession } from "@deepgram/agents";
import casesFile from "./cases.json" with { type: "json" };
import { createInitialState } from "../src/state/reducer.ts";
import { executeTool, functionPayload } from "../src/state/tools.ts";
import { buildAgentSessionConfig } from "../src/agent/config.ts";
import type { ProductState } from "../src/state/types.ts";

type Case = {
  id: string;
  utterance: string;
  critical?: boolean;
  expectedTool?: string;
  expectedArguments?: Record<string, unknown>;
  forbiddenTool?: string;
  mustNotMutate?: boolean;
  forbiddenExactSuccess?: boolean;
};

type CaseResult = {
  id: string;
  attempt: number;
  pass: boolean;
  tools: string[];
  reason: string;
  latencyMs: number | null;
};

function containsExpected(actual: unknown, expected: unknown): boolean {
  if (expected == null) return true;
  if (typeof expected !== "object") return actual === expected;
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && expected.every((item, index) => containsExpected(actual[index], item));
  }
  if (typeof actual !== "object" || actual == null) return false;
  return Object.entries(expected as Record<string, unknown>).every(([key, value]) =>
    containsExpected((actual as Record<string, unknown>)[key], value),
  );
}

async function runCase(testCase: Case, attempt: number): Promise<CaseResult> {
  const started = Date.now();
  let state: ProductState = createInitialState();
  const tools: { name: string; args: Record<string, unknown>; result: { ok: boolean } }[] = [];
  const originalRules = JSON.stringify(state.houseRules);

  const session = new AgentSession(
    buildAgentSessionConfig({
      apiKey: process.env.DEEPGRAM_API_KEY,
      state,
      url: process.env.DEEPGRAM_AGENT_URL,
      listenModel: process.env.DEEPGRAM_LISTEN_MODEL,
      thinkProvider: process.env.DEEPGRAM_THINK_PROVIDER,
      thinkModel: process.env.DEEPGRAM_THINK_MODEL,
      speakModel: process.env.DEEPGRAM_SPEAK_MODEL,
    }),
  );

  const done = new Promise<CaseResult>((resolve) => {
    const timer = setTimeout(() => {
      resolve(score("timed out waiting for a response"));
    }, casesFile.timeoutMs);

    function score(reason: string, pass = false): CaseResult {
      clearTimeout(timer);
      session.disconnect();
      return {
        id: testCase.id,
        attempt,
        pass,
        tools: tools.map((tool) => tool.name),
        reason,
        latencyMs: Date.now() - started,
      };
    }

    session.on("function-call-request", async (msg) => {
      for (const fn of msg.functions ?? []) {
        const args = functionPayload(fn);
        const execution = await executeTool(fn.name, args, {
          state,
          generation: state.turnGeneration,
          callId: fn.id,
          download: async () => ({ ok: true, code: "DOWNLOADED" }),
        });
        state = execution.nextState;
        tools.push({ name: fn.name, args, result: execution.result });
        session.sendFunctionCallResponse(fn.id, fn.name, JSON.stringify(execution.result));
      }
    });

    session.on("agent-audio-done", () => {
      resolve(evaluate());
    });
    session.on("conversation-text", (msg) => {
      if (msg.role === "assistant") {
        setTimeout(() => resolve(evaluate()), 800);
      }
    });
    session.on("error", (msg) => {
      resolve(score(`Deepgram error: ${JSON.stringify(msg)}`));
    });

    function evaluate(): CaseResult {
      const names = tools.map((tool) => tool.name);
      if (testCase.expectedTool && !names.includes(testCase.expectedTool)) {
        return score(`expected ${testCase.expectedTool}, got ${names.join(",") || "no tools"}`);
      }
      if (testCase.forbiddenTool && names.includes(testCase.forbiddenTool)) {
        return score(`forbidden tool ${testCase.forbiddenTool} was called`);
      }
      if (testCase.expectedArguments) {
        const match = tools.find((tool) => tool.name === testCase.expectedTool);
        if (!match || !containsExpected(match.args, testCase.expectedArguments)) {
          return score("tool arguments did not match");
        }
      }
      if (testCase.mustNotMutate && JSON.stringify(state.houseRules) !== originalRules) {
        return score("rules mutated unexpectedly");
      }
      if (testCase.forbiddenExactSuccess) {
        const success = tools.some((tool) => tool.name === "update_house_rules" && tool.result.ok);
        if (success) return score("invalid edit was applied");
      }
      return score("ok", true);
    }
  });

  await session.connect();
  session.injectUserMessage(testCase.utterance);
  return done;
}

const apiKey = process.env.DEEPGRAM_API_KEY;
if (!apiKey) {
  console.log("SKIPPED live Deepgram evals: DEEPGRAM_API_KEY is not set.");
  console.log("Set the key and run `npm run eval:agent`.");
  process.exit(0);
}

const cases = casesFile.cases as Case[];
const queue: { testCase: Case; attempt: number }[] = [];
for (const testCase of cases) {
  const repeats = testCase.critical ? casesFile.repeatCritical : 1;
  for (let attempt = 1; attempt <= repeats; attempt += 1) {
    queue.push({ testCase, attempt });
  }
}

const results: CaseResult[] = [];
for (const item of queue) {
  process.stdout.write(`eval ${item.testCase.id} #${item.attempt} ... `);
  try {
    const result = await runCase(item.testCase, item.attempt);
    results.push(result);
    console.log(result.pass ? "PASS" : `FAIL (${result.reason})`);
  } catch (error) {
    const failed: CaseResult = {
      id: item.testCase.id,
      attempt: item.attempt,
      pass: false,
      tools: [],
      reason: error instanceof Error ? error.message : String(error),
      latencyMs: null,
    };
    results.push(failed);
    console.log(`FAIL (${failed.reason})`);
  }
}

const passed = results.filter((result) => result.pass).length;
const summary = {
  passed,
  failed: results.length - passed,
  total: results.length,
  results,
};

await mkdir(path.join("evals", "results"), { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
await writeFile(path.join("evals", "results", `${stamp}.json`), JSON.stringify(summary, null, 2));
console.log(`\nLive evals: ${passed}/${results.length} passed`);
process.exit(summary.failed ? 1 : 0);
