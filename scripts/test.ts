import { spawn } from "node:child_process";

function run(command: string, args: string[]) {
  return new Promise<number>((resolve) => {
    const child = spawn(command, args, { stdio: "inherit", shell: process.platform === "win32" });
    child.on("close", (code) => resolve(code ?? 1));
  });
}

const frontend = await run("npx", ["vitest", "run"]);
const backend = await run("python3", ["-m", "pytest", "backend/tests", "-q"]);
if (frontend !== 0 || backend !== 0) {
  process.exit(1);
}
