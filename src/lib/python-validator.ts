import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { AuditIssue, EventInput, EventPlan } from "@/types/planner";

export interface PythonValidationResult {
  totalAllocated: number;
  withinBudget: boolean;
  issues: AuditIssue[];
}

function getPythonCandidates(): string[] {
  const candidates: string[] = [];
  if (process.env.PYTHON_BIN) {
    candidates.push(process.env.PYTHON_BIN);
  }
  if (process.platform === "win32" && process.env.LOCALAPPDATA) {
    for (const ver of ["Python312", "Python311", "Python313", "Python310"]) {
      const exe = path.join(
        process.env.LOCALAPPDATA,
        "Programs",
        "Python",
        ver,
        "python.exe"
      );
      if (fs.existsSync(exe)) {
        candidates.push(exe);
      }
    }
  }
  candidates.push("python3", "python");
  return candidates;
}

export async function runPythonValidator(
  input: EventInput,
  plan: EventPlan
): Promise<PythonValidationResult> {
  const scriptPath = path.join(process.cwd(), "python", "validate_plan.py");
  const payload = JSON.stringify({ input, plan });

  let lastError = "Python runtime not found";

  for (const bin of getPythonCandidates()) {
    try {
      const stdout = await new Promise<string>((resolve, reject) => {
        const child = execFile(
          bin,
          [scriptPath],
          { timeout: 8000 },
          (err, out, stderr) => {
            if (err) {
              reject(new Error(stderr || err.message));
              return;
            }
            resolve(out);
          }
        );
        child.stdin?.write(payload);
        child.stdin?.end();
      });

      const parsed = JSON.parse(stdout) as PythonValidationResult;
      return {
        totalAllocated: Number(parsed.totalAllocated) || 0,
        withinBudget: Boolean(parsed.withinBudget),
        issues: Array.isArray(parsed.issues) ? parsed.issues : [],
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  throw new Error(`Python validation failed: ${lastError}`);
}
