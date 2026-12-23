// Self-check for verification-checklist.ts. Run with: npm run check:verification
import assert from "node:assert/strict";
import {
  authorVerification,
  diffRows,
  isLargePrAuthor,
  listOpenPullRequestNumbers,
  MAX_ITEMS,
  renderChecklist,
  revisionKey,
  verificationStatus,
} from "./verification-checklist.ts";

const header = "id,name,brewery_type,city,state_province,phone\r\n";
const baseCsv =
  header +
  "a1,Alpha,micro,Keene,New Hampshire,111\r\n" +
  "b2,Beta,micro,Dover,New Hampshire,222\r\n" +
  "c3,Gamma,micro,Exeter,New Hampshire,333\r\n";
const headCsv =
  header +
  "a1,Alpha,closed,Keene,New Hampshire,999\r\n" + // updated
  "b2,Beta,micro,Dover,New Hampshire,222\r\n" + //   unchanged
  ",New <!-- k:x --> Brew,micro,Lee,New Hampshire,\r\n"; // added, with a name trying to inject structure
//                                                          Gamma is removed

// Detects adds, updates and removes, and sanitizes untrusted names.
const items = diffRows("data/nh.csv", baseCsv, headCsv);
assert.deepEqual(
  items.map((item) => [item.action, item.breweryName, item.changedFields.join()]),
  [
    ["Update", "Alpha", "brewery_type,phone"],
    ["Add", "New !-- k:x -- Brew", ""],
    ["Remove", "Gamma", ""],
  ],
);

// The contract is tied both to the head commit and the exact rows. A push or row edit is a new revision.
const revision = revisionKey(items, "head-sha");
const itemsAfterPush = diffRows("data/nh.csv", baseCsv, headCsv.replace("999", "998"));
assert.notEqual(revisionKey(items, "new-head-sha"), revision);
assert.notEqual(revisionKey(itemsAfterPush, "head-sha"), revision);

// The bot comment is human-readable only: no fake checkboxes, hidden per-row tick keys, or visible commit details.
const comment = renderChecklist(items, revision, "contributor");
assert.match(comment, /obdb-verification-checklist:head-sha\./);
assert.match(comment, /@contributor/);
assert.match(comment, /human/i);
assert.match(comment, /AI/);
assert.match(comment, /^- .*👍/m);
assert.match(comment, /^- .*👎/m);
assert.match(comment, /### Changes to verify/);
assert.match(comment, /- Update: Alpha \(Keene, New Hampshire\): brewery_type, phone/);
assert.doesNotMatch(comment, /applies to commit/);
assert.doesNotMatch(comment, /- \[[ xX]\]/);
assert.doesNotMatch(comment, /<!-- k:/);

// Status is pending until the author has reacted, failure when they report a problem, and no-data PRs pass immediately.
assert.equal(verificationStatus(items, "none").state, "pending");
assert.equal(verificationStatus(items, "approved").state, "success");
assert.equal(verificationStatus(items, "rejected").state, "failure");
assert.deepEqual(verificationStatus([], "none"), { state: "success", description: "No brewery data changes" });
assert.match(renderChecklist([], revisionKey([], "head"), "contributor"), /No brewery data changes\./);

// Only a human thumbs-up or thumbs-down from the PR author counts; thumbs-down wins if both are present.
const reactions = [
  { content: "+1", user: { login: "maintainer", type: "User" } },
  { content: "+1", user: { login: "contributor", type: "Bot" } },
  { content: "heart", user: { login: "contributor", type: "User" } },
];
assert.equal(authorVerification(reactions, "contributor"), "none");
assert.equal(
  authorVerification(
    [...reactions, { content: "+1", user: { login: "contributor", type: "User" } }],
    "contributor",
  ),
  "approved",
);
assert.equal(
  authorVerification(
    [
      ...reactions,
      { content: "+1", user: { login: "contributor", type: "User" } },
      { content: "-1", user: { login: "contributor", type: "User" } },
    ],
    "contributor",
  ),
  "rejected",
);

// PRs over the limit get no per-row verification path and a failing status.
const hugeCsv = header + Array.from({ length: MAX_ITEMS + 1 }, (_, n) => `,Brewery ${n},micro,X,Y,\r\n`).join("");
const hugeItems = diffRows("data/x.csv", header, hugeCsv);
assert.equal(verificationStatus(hugeItems, "approved").state, "failure");
assert.match(renderChecklist(hugeItems, revisionKey(hugeItems, "head"), "contributor"), /split it into smaller PRs/);
assert.equal(verificationStatus(hugeItems, "none", true).state, "pending");
assert.equal(verificationStatus(hugeItems, "approved", true).state, "success");
assert.equal(verificationStatus(hugeItems, "rejected", true).state, "failure");
const allowedLargeComment = renderChecklist(hugeItems, revisionKey(hugeItems, "head"), "chrisjm", true);
assert.match(allowedLargeComment, /Maintainer override/);
assert.match(allowedLargeComment, /### Changes to verify/);
assert.match(allowedLargeComment, /Brewery 200/);
assert.equal(isLargePrAuthor("ChrisJM", "other, chrisjm"), true);
assert.equal(isLargePrAuthor("chris", "chrisjm"), false);
assert.equal(isLargePrAuthor("chrisjm", ""), false);
const oversizedCommentItems = hugeItems.map((item) => ({ ...item, breweryName: "x".repeat(400) }));
assert.throws(
  () => renderChecklist(oversizedCommentItems, revisionKey(hugeItems, "head"), "chrisjm", true),
  /65,536-character comment limit/,
);

process.env.GITHUB_REPOSITORY = "owner/repo";
process.env.GITHUB_TOKEN = "token";
const originalFetch = globalThis.fetch;
const requestedUrls: string[] = [];
globalThis.fetch = (async (input: unknown) => {
  const url = new URL(String(input));
  requestedUrls.push(url.pathname + url.search);
  const page = Number(url.searchParams.get("page"));
  const count = page === 1 ? 100 : 37;
  const pullRequests = Array.from({ length: count }, (_, index) => ({ number: (page - 1) * 100 + index + 1 }));
  return new Response(JSON.stringify(pullRequests), { status: 200 });
}) as typeof fetch;
const openPullRequestNumbers = await listOpenPullRequestNumbers();
globalThis.fetch = originalFetch;
assert.equal(openPullRequestNumbers.length, 137);
assert.equal(openPullRequestNumbers.at(-1), 137);
assert.equal(requestedUrls.length, 2);
assert.match(requestedUrls[0], /\/pulls\?state=open&per_page=100&page=1/);
assert.match(requestedUrls[1], /page=2/);

console.log("verification-checklist: ok");
