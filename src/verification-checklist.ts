/**
 * Human verification checklist for brewery data pull requests.
 *
 * For every PR, this script:
 *   1. Compares the PR's CSV files with the base branch, row by row.
 *   2. Posts one bot-owned discussion comment listing each added/updated/removed brewery.
 *      The comment is tied to the PR head commit and the exact rows being verified.
 *   3. Sets a `human-verification` commit status from the PR author's reaction:
 *      thumbs-up passes, thumbs-down fails, and anything else is ignored.
 *
 * Dry run is the default. Nothing is written to GitHub unless VERIFICATION_APPLY=true.
 *
 * Run locally (prints the checklist, never calls GitHub):
 *   node --experimental-strip-types src/verification-checklist.ts origin/master <pr-ref>
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import Papa from "papaparse";

const COMMENT_MARKER_PREFIX = "<!-- obdb-verification-checklist:";
const COMMENT_MARKER_SUFFIX = " -->";
const ACTIONS_BOT_LOGIN = "github-actions[bot]";

export const MAX_ITEMS = 200;
const STATUS_CONTEXT = "human-verification";

type CsvRow = Record<string, string>;
type GitHubUser = { login?: string; type?: string };
type Reaction = { content?: string; user?: GitHubUser };
export type AuthorVerification = "approved" | "rejected" | "none";

export type ChecklistItem = {
  file: string;
  action: "Add" | "Update" | "Remove";
  breweryName: string;
  location: string;
  changedFields: string[];
  /**
   * Stable identity plus row-content hash. The content hash makes a changed row part of
   * a new verification revision, so an old author reaction cannot approve the new row.
   */
  rowKey: string;
};

const sha1 = (text: string) => createHash("sha1").update(text).digest("hex");

/**
 * CSV values come from untrusted contributors and end up in Markdown. Removing these characters
 * keeps a brewery name from breaking the layout or falsifying checklist structure.
 */
export const sanitize = (text = "") => text.replace(/[<>`[\]|\r\n]/g, "").trim();

/**
 * Indexes rows by a stable identity so base and head rows can be matched.
 * New rows don't get an `id` until the maintainer assigns one at merge time, so those fall back to name + city.
 */
function indexRowsByIdentity(csv: string) {
  const rowsByIdentity = new Map<string, CsvRow>();
  const rows = Papa.parse<CsvRow>(csv, { header: true, skipEmptyLines: true }).data;
  for (const row of rows) {
    let identity = row.id?.trim() || `${row.name?.trim()}|${row.city?.trim()}`;
    // Keep accidental duplicates as separate entries instead of silently overwriting one.
    while (rowsByIdentity.has(identity)) identity += "+";
    rowsByIdentity.set(identity, row);
  }
  return rowsByIdentity;
}

function changedFieldsBetween(oldRow: CsvRow, newRow: CsvRow) {
  return Object.keys(newRow).filter(
    (field) => (newRow[field] ?? "").trim() !== (oldRow[field] ?? "").trim(),
  );
}

/** Compares one CSV file at base and head, and returns a checklist item per changed brewery. */
export function diffRows(file: string, baseCsv: string, headCsv: string): ChecklistItem[] {
  const baseRows = indexRowsByIdentity(baseCsv);
  const headRows = indexRowsByIdentity(headCsv);

  const makeItem = (
    action: ChecklistItem["action"],
    identity: string,
    row: CsvRow,
    changedFields: string[] = [],
  ): ChecklistItem => ({
    file,
    action,
    breweryName: sanitize(row.name),
    location: [row.city, row.state_province].map(sanitize).filter(Boolean).join(", "),
    changedFields: changedFields.map(sanitize),
    rowKey: `${sha1(`${file}|${identity}`).slice(0, 12)}.${sha1(JSON.stringify(row)).slice(0, 8)}`,
  });

  const items: ChecklistItem[] = [];

  for (const [identity, headRow] of headRows) {
    const baseRow = baseRows.get(identity);
    if (!baseRow) {
      items.push(makeItem("Add", identity, headRow));
      continue;
    }
    const changedFields = changedFieldsBetween(baseRow, headRow);
    if (changedFields.length > 0) items.push(makeItem("Update", identity, headRow, changedFields));
  }

  for (const [identity, baseRow] of baseRows) {
    if (!headRows.has(identity)) items.push(makeItem("Remove", identity, baseRow));
  }

  return items;
}

/**
 * Identifies the exact verification contract: this head commit plus these rows.
 * The base branch can move while the head SHA stays fixed, so the row keys are part of it.
 */
export function revisionKey(items: ChecklistItem[], headSha: string) {
  const rowKeys = items.map((item) => item.rowKey).join();
  return `${headSha}.${sha1(rowKeys).slice(0, 8)}`;
}

const commentMarker = (revision: string) => `${COMMENT_MARKER_PREFIX}${revision}${COMMENT_MARKER_SUFFIX}`;

/** Renders the one bot-owned comment that the PR author reacts to after manual verification. */
export function renderChecklist(items: ChecklistItem[], revision: string, authorLogin: string, allowLarge = false) {
  const lines = [commentMarker(revision), "## Human verification", ""];

  if (items.length > MAX_ITEMS && !allowLarge) {
    lines.push(
      `This PR changes ${items.length} breweries (limit ${MAX_ITEMS}). ` +
        "Please split it into smaller PRs so each change can be verified.",
    );
    return lines.join("\n");
  }
  if (items.length === 0) {
    lines.push("No brewery data changes.");
    return lines.join("\n");
  }

  lines.push(
    `Hi **@${authorLogin}**! Thank you so much for your contribution to this dataset! 🍻`,
    "",
    ...(items.length > MAX_ITEMS
      ? [`**Maintainer override:** @${authorLogin} is allowlisted to verify this oversized batch.`, ""]
      : []),
    "Open Brewery DB depends on **human** review, so please take the time to verify each change below against its source.",
    "",
    "While it's fine to use AI to gather information, please make the final verification yourself.",
    "",
    "When you're done:",
    "",
    "- Add a 👍 to this comment if everything looks correct.",
    "- Add a 👎 and leave a note if something looks wrong.",
    "",
    "",
    "### Changes to verify",
  );

  let currentFile = "";
  for (const item of items) {
    if (item.file !== currentFile) {
      currentFile = item.file;
      lines.push("", `**\`${sanitize(currentFile)}\`**`, "");
    }
    const location = item.location ? ` (${item.location})` : "";
    const fields = item.changedFields.length > 0 ? `: ${item.changedFields.join(", ")}` : "";
    lines.push(`- ${item.action}: ${item.breweryName}${location}${fields}`);
  }

  // ponytail: one checklist comment; add paged verification if batches exceed GitHub's limit.
  const comment = lines.join("\n");
  if (comment.length > 65_536) {
    throw new Error("Checklist exceeds GitHub's 65,536-character comment limit; split this PR.");
  }
  return comment;
}

export function isLargePrAuthor(authorLogin: string, allowedAuthors = "") {
  return allowedAuthors.split(",").some(
    (login) => login.trim().toLowerCase() === authorLogin.toLowerCase(),
  );
}

export function verificationStatus(items: ChecklistItem[], verification: AuthorVerification, allowLarge = false) {
  if (items.length > MAX_ITEMS && !allowLarge) {
    return { state: "failure", description: `${items.length} changes; please split into PRs of at most ${MAX_ITEMS}` };
  }
  if (items.length === 0) return { state: "success", description: "No brewery data changes" };
  if (verification === "rejected") {
    return { state: "failure", description: `${items.length} changes need attention after PR author review` };
  }
  return {
    state: verification === "approved" ? "success" : "pending",
    description: verification === "approved"
      ? `${items.length} changes verified by PR author`
      : `${items.length} changes awaiting PR author verification`,
  };
}

/**
 * Only the current human PR author's reactions count. An explicit thumbs-down wins over
 * thumbs-up because both reactions can be present at once, and a reported problem should block.
 */
export function authorVerification(reactions: Reaction[], authorLogin: string): AuthorVerification {
  const authorReactions = reactions.filter(
    (reaction) => reaction.user?.login === authorLogin && reaction.user?.type === "User",
  );
  if (authorReactions.some((reaction) => reaction.content === "-1")) return "rejected";
  if (authorReactions.some((reaction) => reaction.content === "+1")) return "approved";
  return "none";
}

// --- Reading the PR's changes from git -------------------------------------------------------

const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });

/** File contents at a commit, or "" if the file doesn't exist there (newly added or deleted). */
function fileAtCommit(commit: string, file: string) {
  try {
    return git("show", `${commit}:${file}`);
  } catch {
    return "";
  }
}

/**
 * Lists every brewery change between two git refs. PR files are only read as data with `git show`.
 * They are never checked out or executed (see the workflow file for why that matters).
 */
export function collectChangesFromGit(baseRef: string, headRef: string) {
  // Diff against the merge base, like GitHub's "Files changed" tab, so that commits landing on
  // master after the PR was opened don't appear as changes in the PR.
  const mergeBase = git("merge-base", baseRef, headRef).trim();
  const changedFiles = git("diff", "--name-only", mergeBase, headRef, "--", ":(glob)data/**/*.csv")
    .split("\n")
    .filter(Boolean);
  return changedFiles.flatMap((file) =>
    diffRows(file, fileAtCommit(mergeBase, file), fileAtCommit(headRef, file)),
  );
}

// --- GitHub API ------------------------------------------------------------------------------

async function githubApi(method: string, path: string, body?: unknown): Promise<any> {
  const response = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      accept: "application/vnd.github+json",
      "content-type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  return response.json();
}

const applyChanges = process.env.VERIFICATION_APPLY === "true";

/** Every write to GitHub goes through here, so that dry run (the default) only prints what would happen. */
async function writeToGitHub(method: string, path: string, body: unknown) {
  if (applyChanges) return githubApi(method, path, body);
  console.log(`[dry-run] ${method} ${path}\n${JSON.stringify(body, null, 2)}`);
}

const isActionsBotComment = (comment: any) =>
  comment.user?.login === ACTIONS_BOT_LOGIN && comment.user?.type === "Bot";

async function findChecklistComment(prNumber: number, revision: string) {
  const marker = commentMarker(revision);
  for (let page = 1; ; page++) {
    const comments = await githubApi("GET", `/issues/${prNumber}/comments?per_page=100&page=${page}`);
    // Only trust the expected Actions bot. Anyone can copy the hidden marker into a comment.
    const checklistComment = comments.find(
      (comment: any) => isActionsBotComment(comment) && comment.body.startsWith(marker),
    );
    if (checklistComment) return checklistComment;
    if (comments.length < 100) return undefined;
  }
}

async function ensureChecklistComment(prNumber: number, revision: string, body: string) {
  const existing = await findChecklistComment(prNumber, revision);
  if (!existing) {
    return (await writeToGitHub("POST", `/issues/${prNumber}/comments`, { body })) ?? { id: undefined, body };
  }
  if (existing.body !== body) {
    await writeToGitHub("PATCH", `/issues/comments/${existing.id}`, { body });
    return { ...existing, body };
  }
  return existing;
}

async function authorVerificationForComment(commentId: number, authorLogin: string) {
  const reactions: Reaction[] = [];
  for (let page = 1; ; page++) {
    const pageReactions = await githubApi("GET", `/issues/comments/${commentId}/reactions?per_page=100&page=${page}`);
    reactions.push(...pageReactions);
    if (pageReactions.length < 100) return authorVerification(reactions, authorLogin);
  }
}

export async function listOpenPullRequestNumbers() {
  const pullRequestNumbers: number[] = [];
  for (let page = 1; ; page++) {
    const pullRequests = await githubApi("GET", `/pulls?state=open&per_page=100&page=${page}`);
    pullRequestNumbers.push(...pullRequests.map((pullRequest: any) => pullRequest.number));
    if (pullRequests.length < 100) return pullRequestNumbers;
  }
}

// --- Entry points ----------------------------------------------------------------------------

function runLocally(baseRef: string, headRef: string) {
  const items = collectChangesFromGit(baseRef, headRef);
  const revision = revisionKey(items, headRef);
  console.log(renderChecklist(items, revision, "pr-author"));
  console.log(verificationStatus(items, "none"));
}

async function verifyPullRequest(prNumber: number) {
  const pr = await githubApi("GET", `/pulls/${prNumber}`);
  if (pr.state !== "open") throw new Error(`PR #${prNumber} is not open.`);

  git("fetch", "--no-tags", "origin", `refs/pull/${prNumber}/head`);
  const items = collectChangesFromGit(pr.base.sha, pr.head.sha);
  const revision = revisionKey(items, pr.head.sha);

  // Clear any older success on this SHA before doing work that can fail. The final status below
  // is the only place success is written for this revision.
  await writeToGitHub("POST", `/statuses/${pr.head.sha}`, {
    context: STATUS_CONTEXT,
    state: "pending",
    description: "Refreshing human verification",
  });

  const allowLarge = isLargePrAuthor(pr.user.login, process.env.VERIFICATION_LARGE_PR_AUTHORS);
  let verification: AuthorVerification = "none";
  if (items.length > 0) {
    const body = renderChecklist(items, revision, pr.user.login, allowLarge);
    const comment = await ensureChecklistComment(prNumber, revision, body);
    if ((items.length <= MAX_ITEMS || allowLarge) && typeof comment.id === "number") {
      verification = await authorVerificationForComment(comment.id, pr.user.login);
    }
  }

  await writeToGitHub("POST", `/statuses/${pr.head.sha}`, {
    context: STATUS_CONTEXT,
    ...verificationStatus(items, verification, allowLarge),
  });
}

async function scanOpenPullRequests() {
  const pullRequestNumbers = await listOpenPullRequestNumbers();
  console.log(`Refreshing human verification for ${pullRequestNumbers.length} open pull requests.`);
  const failures: number[] = [];

  for (const prNumber of pullRequestNumbers) {
    try {
      await verifyPullRequest(prNumber);
    } catch (error) {
      failures.push(prNumber);
      console.error(`PR #${prNumber}: ${error instanceof Error ? error.message : error}`);
    }
  }

  if (failures.length > 0) {
    throw new Error(`Verification failed for ${failures.length} open pull requests: ${failures.join(", ")}`);
  }
}

async function runInWorkflow(eventPath: string) {
  const event = JSON.parse(readFileSync(eventPath, "utf8"));
  if (!applyChanges) console.log("Dry run: set repo variable VERIFICATION_APPLY=true to write to GitHub.");

  const prNumber = Number(event.pull_request?.number ?? process.env.VERIFICATION_PR_NUMBER);
  // Scheduled ticks and a blank workflow_dispatch both refresh every open pull request.
  if (process.env.GITHUB_EVENT_NAME === "schedule" || !Number.isInteger(prNumber) || prNumber <= 0) {
    await scanOpenPullRequests();
    return;
  }

  await verifyPullRequest(prNumber);
}

if (import.meta.main) {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (eventPath) await runInWorkflow(eventPath);
  else runLocally(process.argv[2], process.argv[3]);
}
