import { spawn } from "node:child_process";

type Stage = { name: string; command: string; args: string[]; optional?: boolean };

function run(command: string, args: string[]) {
  return new Promise<{ code: number }>((resolve) => {
    const child = spawn(command, args, { stdio: "inherit", shell: process.platform === "win32" });
    child.on("close", (code) => resolve({ code: code ?? 1 }));
  });
}

const stages: Stage[] = [
  { name: "lint", command: "npx", args: ["eslint", "."] },
  { name: "typecheck", command: "npx", args: ["tsc", "-b", "--pretty", "false"] },
  { name: "offline-tests", command: "npm", args: ["test"] },
  { name: "production-build", command: "npx", args: ["tsc", "-b"] },
  { name: "production-build-vite", command: "npx", args: ["vite", "build"] },
  { name: "live-evals", command: "npx", args: ["tsx", "evals/runAgentEval.ts"], optional: true },
];

const results: { name: string; status: "PASS" | "FAIL" | "SKIPPED" }[] = [];

for (const stage of stages) {
  if (stage.name === "live-evals" && !process.env.DEEPGRAM_API_KEY) {
    results.push({ name: stage.name, status: "SKIPPED" });
    continue;
  }
  const { code } = await run(stage.command, stage.args);
  results.push({ name: stage.name, status: code === 0 ? "PASS" : "FAIL" });
}

console.log("\nVerification summary");
for (const result of results) {
  console.log(`${result.status.padEnd(8)} ${result.name}`);
}

const failed = results.filter((result) => result.status === "FAIL");
const skipped = results.filter((result) => result.status === "SKIPPED");
if (skipped.length) {
  console.log("Live Deepgram evals were skipped. Set DEEPGRAM_API_KEY and run `npm run eval:agent`.");
}
process.exit(failed.length ? 1 : 0);
