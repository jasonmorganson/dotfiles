import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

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

if (import.meta.main) {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
  assert.equal(git("status", "--porcelain", "-uall", "--", ".", ":(exclude)mise.lock"), "",
    "Unexpected changes outside mise.lock");
  const { lock, summary } = updates(git("show", "HEAD:mise.lock"), readFileSync("mise.lock", "utf8"));
  writeFileSync("mise.lock", lock);
  writeFileSync(process.argv[2], summary);
  console.log(summary || "No eligible tool updates.");
}
