// Publishing = one commit on main via the GitHub Git Data API.
//
// Why the Git Data API and not six file uploads:
//  - atomic: all six JSON files land in ONE commit, or none do — the page can
//    never be left with half-updated content;
//  - one message in history: "Tartalom: admin felületről közzétéve", undoable
//    with a single git revert;
//  - no force push: if main moved since we read it, the ref update fails 422
//    and the editor asks her to try again instead of overwriting someone's work.
//
// The token is a fine-grained PAT (Contents: read/write on this repo only),
// stored in the Vercel project env — never in the browser, never in the repo.

import type { ContentBundle } from "@/lib/content";

export const REPO = "elekpetra99/elekpetra";
export const BRANCH = "main";

const API = process.env.GITHUB_API_URL ?? "https://api.github.com";

export class GitHubError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "GitHubError";
  }
}

async function gh<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new GitHubError("GITHUB_TOKEN missing", 503);

  const response = await fetch(`${API}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new GitHubError(body?.message ?? `GitHub ${response.status}`, response.status);
  }
  return (await response.json()) as T;
}

const FILES: { key: keyof ContentBundle; path: string }[] = [
  { key: "site", path: "content/site.json" },
  { key: "about", path: "content/about.json" },
  { key: "masterclasses", path: "content/masterclasses.json" },
  { key: "gallery", path: "content/gallery.json" },
  { key: "videos", path: "content/videos.json" },
  { key: "articles", path: "content/articles.json" },
];

const serialize = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

export type PublishResult = {
  sha: string;
  url: string;
  /** true when the content was already identical to main — no commit created */
  unchanged: boolean;
};

export async function publishContent(
  content: ContentBundle,
  message: string
): Promise<PublishResult> {
  // 1. What is on main right now — the parent of our commit and the tree we build on.
  const ref = await gh<{ object: { sha: string } }>(
    `/repos/${REPO}/git/ref/heads/${BRANCH}`
  );
  const parentSha = ref.object.sha;
  const parent = await gh<{ tree: { sha: string } }>(
    `/repos/${REPO}/git/commits/${parentSha}`
  );
  const baseTree = parent.tree.sha;

  // 2. One blob per file, then a single tree that replaces just those paths.
  const entries: { path: string; mode: string; type: string; sha: string }[] = [];
  for (const { key, path } of FILES) {
    const blob = await gh<{ sha: string }>(`/repos/${REPO}/git/blobs`, {
      method: "POST",
      body: JSON.stringify({ content: serialize(content[key]), encoding: "utf-8" }),
    });
    entries.push({ path, mode: "100644", type: "blob", sha: blob.sha });
  }

  const tree = await gh<{ sha: string }>(`/repos/${REPO}/git/trees`, {
    method: "POST",
    body: JSON.stringify({ base_tree: baseTree, tree: entries }),
  });

  // Identical tree = nothing changed. Do not manufacture an empty commit.
  if (tree.sha === baseTree) {
    return {
      sha: parentSha,
      url: `https://github.com/${REPO}/commit/${parentSha}`,
      unchanged: true,
    };
  }

  // 3. Commit, then move main to it — without force, so a concurrent write wins
  //    with a 422 instead of being overwritten.
  const commit = await gh<{ sha: string }>(`/repos/${REPO}/git/commits`, {
    method: "POST",
    body: JSON.stringify({ message, tree: tree.sha, parents: [parentSha] }),
  });

  await gh(`/repos/${REPO}/git/refs/heads/${BRANCH}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });

  return {
    sha: commit.sha,
    url: `https://github.com/${REPO}/commit/${commit.sha}`,
    unchanged: false,
  };
}
