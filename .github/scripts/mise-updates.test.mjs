import { expect, test } from "bun:test";
import { updates } from "./mise-updates.mjs";

function tool(version, specifier = "latest") {
  return `[[tools.example]]
version = "${version}"
backend = "github:example/tool"
specifiers = ["${specifier}"]

[tools.example."platforms.linux-x64"]
checksum = "digest"
url = "https://example.com/download"
`;
}

test("skip unchanged versions and metadata-only churn", () => {
  const before = tool("2.0.0");
  expect(updates(before, before.replace("digest", "refreshed"))).toEqual({ lock: before, summary: "" });
});

test("summarize matching upgrades and preserve exact pins and skills", () => {
  const pin = tool("9.0.0", "9.0.0").replaceAll("tools.example", "tools.pnpm");
  const old = '[[skills.gh]]\ncommit = "old"\n' + pin + tool("2.9.0", "2");
  const next = old.replace("2.9.0", "2.10.0");
  const { lock, summary } = updates(old, next.replace("old", "new"));
  expect(lock).toBe(next);
  expect(summary).toContain("| `example` | 2.9.0 | 2.10.0 |");
});

test("reject downgrades, pin changes, incompatible majors and lost coverage", () => {
  const old = tool("2.9.0");
  const next = tool("2.10.0");
  expect(() => updates(next, old)).toThrow("Downgrade");
  for (const spec of ["2.9.0", "2"]) {
    expect(() => updates(tool("2.9.0", spec), tool("3.0.0", spec))).toThrow("constraint");
  }
  expect(() => updates(old, tool("2.10.0", "2"))).toThrow("constraint");
  expect(() => updates(old, next.replace("linux-x64", "macos-x64"))).toThrow("Removed");
  expect(() => updates(old, next.replace("checksum", "other"))).toThrow("Missing");
  expect(() => updates(old + 'tree = "old-digest"\n', next)).toThrow("Missing tree");
});
