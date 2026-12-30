import { expect, test } from "bun:test";
import { audit, auditSummary, updates } from "./mise-updates.mjs";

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

function report(version, ids) {
  const vulnerabilities = ids.map(id => ({ tool: "github:example/tool", version, id }));
  return audit(tool(version), () => ({
    status: ids.length ? 1 : 0, stdout: JSON.stringify({ vulnerabilities, unchecked: [] }),
  }));
}

test("audit explicit backends across platforms once per locked version", () => {
  const mac = tool("2.0.0").replace("linux-x64", "macos-arm64");
  const other = tool("1.0.0").replaceAll("tools.example", "tools.other")
    .replace("github:example/tool", "conda:eza");
  const result = audit(mac + other, (cmd, args) => {
    expect(cmd).toBe("mise");
    expect(args).toEqual(["audit", "--json", "github:example/tool@2.0.0", "conda:eza@1.0.0"]);
    return { status: 0, stdout: JSON.stringify({
      vulnerabilities: [], unchecked: [{ tool: "conda:eza", version: "1.0.0" }],
    }) };
  });
  expect(auditSummary(result, result).report).toContain("conda:eza@1.0.0");
});

test("only newly introduced advisories block publication, even at equal counts", () => {
  const old = report("1.0.0", ["CVE-old", "CVE-same"]);
  const next = report("2.0.0", ["CVE-new", "CVE-same"]);
  const result = auditSummary(old, next);
  expect(result.blocked).toBe(true);
  for (const label of ["Introduced", "Resolved", "Remaining"]) {
    expect(result.report).toContain(label + " (1)");
  }
  expect(auditSummary(old, old).blocked).toBe(false);
  expect(auditSummary(old, report("2.0.0", ["CVE-same"])).blocked).toBe(false);
  expect(auditSummary(old, report("2.0.0", [])).blocked).toBe(false);
});

test("fail closed on audit errors or incomplete reports", () => {
  for (const stdout of ["", "{}", '{"vulnerabilities":[],"unchecked":[]}']) {
    expect(() => audit(tool("1.0.0"), () => ({ status: 1, stdout }))).toThrow();
  }
});

test("lost audit coverage is not a resolution", () => {
  const before = report("1.0.0", ["CVE-old"]);
  const after = { findings: new Map(), unchecked: [{ tool: "github:example/tool", version: "2.0.0" }] };
  expect(auditSummary(before, after).report).toContain("Resolved (0)");
});

for (const field of ["signer", "provenance"]) {
  test(`preserve pinned ${field} across the whole update batch`, () => {
    const other = version => tool(version).replaceAll("tools.example", "tools.other");
    const old = tool("1.0.0") + other("1.0.0");
    const next = tool("2.0.0") + other("2.0.0").replace("digest", "new-digest");
    const pin = `${field} = "trusted"\n`;
    for (const change of ["", `${field} = "other"\n`]) {
      expect(() => updates(old + pin, next + change)).toThrow(`${field} for other platforms.linux-x64`);
    }
    expect(updates(old, next + pin).lock).toBe(next + pin);
    expect(updates(old + pin, next + pin).lock).toBe(next + pin);
  });
}
