import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";

// Mise writes one table per tool and option set, including distinct platform
// selectors for some GitHub tools. Keep unrelated metadata and skills intact.
function entries(text) {
  const result = new Map();
  for (const block of text.split(/(?=^\[\[)/m).filter(s => s.startsWith("[[tools."))) {
    const { tools } = Bun.TOML.parse(block);
    const [[name, [tool]]] = Object.entries(tools);
    const key = JSON.stringify([name, tool.backend, Object.entries(tool.options ?? {}).sort()]);
    assert(!result.has(key), `Ambiguous lock for ${name}`);
    result.set(key, { name, tool, block });
  }
  return result;
}

export function updates(before, after) {
  const old = entries(before);
  const next = entries(after);
  assert(old.size && old.size === next.size, "Tool set changed");
  const rows = new Set();
  let lock = before;
  for (const [key, { name, tool, block }] of old) {
    const candidate = next.get(key);
    assert(candidate, `Missing tool or changed backend/options for ${name}`);
    const current = candidate.tool;
    assert.deepEqual(current.specifiers, tool.specifiers, `Changed constraint for ${name}`);
    for (const platform of Object.keys(tool).filter(k => k.startsWith("platforms."))) {
      assert(current[platform], `Removed ${name} ${platform}`);
      for (const field of ["checksum", "url", "tree"]) {
        if (tool[platform][field]) assert(current[platform][field], `Missing ${field} for ${name} ${platform}`);
      }
      for (const field of ["signer", "provenance"]) {
        const pinned = tool[platform][field];
        assert(!pinned || current[platform][field] === pinned,
          `Missing or changed ${field} for ${name} ${platform}`);
      }
    }
    if (tool.version === current.version) continue;
    assert(tool.specifiers.every(s => s === "latest" ||
      (/^\d+(\.\d+)?$/.test(s) && current.version.startsWith(s + "."))),
      `Changed pin or exceeded constraint for ${name}`);
    assert(Bun.semver.order(current.version, tool.version) > 0, `Downgrade for ${name}`);
    rows.add(`| \`${name}\` | ${tool.version} | ${current.version} |`);
    lock = lock.replace(block, () => candidate.block);
  }
  if (!rows.size) return { lock: before, summary: "" };
  Bun.TOML.parse(lock);
  const summary = [
    "Mise refreshed matching tool versions with a minimum release age of three days.",
    "", "| Tool | Previous | Updated |", "| --- | --- | --- |", ...[...rows].sort(),
    "", "Review the lockfile and test results before merging.", "",
  ].join("\n");
  return { lock, summary };
}

// Explicit requests include macOS-only tools on the Linux updater runner.
export function audit(lock, run = spawnSync) {
  const requests = new Set();
  for (const { tool } of entries(lock).values()) {
    requests.add(`${tool.backend}@${tool.version}`);
  }
  assert(requests.size, "Cannot audit an empty lockfile");
  const { status, stdout, error } = run("mise", ["audit", "--json", ...requests], {
    encoding: "utf8", stdio: ["ignore", "pipe", "inherit"],
  });
  if (error) throw error;
  const { vulnerabilities, unchecked } = JSON.parse(stdout);
  assert(Array.isArray(vulnerabilities) && Array.isArray(unchecked), "Invalid audit report");
  // Mise exits 1 for findings as well as errors. Require a consistent report.
  assert.equal(status, vulnerabilities.length ? 1 : 0, "Mise audit failed");
  for (const row of [...vulnerabilities, ...unchecked]) {
    assert(requests.has(`${row.tool}@${row.version}`), "Unexpected audit target");
  }
  const findings = new Map();
  for (const { tool, version, id } of vulnerabilities) {
    assert(typeof id === "string" && /^[\w.-]+$/.test(id), "Invalid advisory ID");
    findings.set(`${tool}:${id}`, `\`${tool}@${version}\` [${id}](https://osv.dev/vulnerability/${id})`);
  }
  return { findings, unchecked };
}

export function auditSummary(before, after) {
  const introduced = [], remaining = [], resolved = [];
  for (const [key, item] of after.findings) {
    (before.findings.has(key) ? remaining : introduced).push(item);
  }
  for (const [key, item] of before.findings) {
    if (!after.findings.has(key) && !after.unchecked.some(r => key.startsWith(r.tool + ":"))) {
      resolved.push(item);
    }
  }
  const lines = ["## Vulnerability audit", ""];
  const groups = {
    Introduced: introduced,
    Resolved: resolved,
    Remaining: remaining,
    Unchecked: after.unchecked.map(r => `\`${r.tool}@${r.version}\``),
  };
  for (const [label, items] of Object.entries(groups)) {
    lines.push(`**${label} (${items.length})**`, ...items.sort().map(item => `- ${item}`), "");
  }
  return { report: lines.join("\n"), blocked: introduced.length > 0 };
}

if (import.meta.main) {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
  assert.equal(git("status", "--porcelain", "-uall", "--", ".", ":(exclude)mise.lock"), "",
    "Unexpected changes outside mise.lock");
  const before = git("show", "HEAD:mise.lock");
  let result;
  try {
    result = updates(before, readFileSync("mise.lock", "utf8"));
  } catch (error) {
    if (process.env.GITHUB_STEP_SUMMARY) {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Update blocked\n\n${error.message}\n`);
    }
    throw error;
  }
  const { lock, summary } = result;
  writeFileSync("mise.lock", lock);
  const baseline = audit(before);
  const { report, blocked } = auditSummary(baseline, summary ? audit(lock) : baseline);
  const body = (summary || "No eligible tool updates.\n") + "\n" + report;
  console.log(body);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, body);
  assert(!blocked, "New vulnerabilities detected. Publication blocked.");
  writeFileSync(process.argv[2], summary ? body : "");
}
