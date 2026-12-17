// Publishing = one commit on main via the GitHub Git Data API.
//
// Why the Git Data API and not file uploads:
//  - atomic: every blob, tree and deletion lands in ONE commit, or none do —
//    the page can never be left with half-updated content;
//  - one message in history, undoable with a single git revert;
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

type Head = { parentSha: string; baseTree: string };

async function getHead(): Promise<Head> {
  const ref = await gh<{ object: { sha: string } }>(`/repos/${REPO}/git/ref/heads/${BRANCH}`);
  const parentSha = ref.object.sha;
  const commit = await gh<{ tree: { sha: string } }>(`/repos/${REPO}/git/commits/${parentSha}`);
  return { parentSha, baseTree: commit.tree.sha };
}

async function listTree(treeSha: string): Promise<string[]> {
  const tree = await gh<{ tree?: { path: string }[] }>(
    `/repos/${REPO}/git/trees/${treeSha}?recursive=1`
  );
  return (tree.tree ?? []).map((entry) => entry.path);
}

async function readRepoFile(path: string): Promise<string | null> {
  try {
    const file = await gh<{ content?: string }>(`/repos/${REPO}/contents/${path}?ref=${BRANCH}`);
    if (!file.content) return null;
    return Buffer.from(file.content.replace(/\n/g, ""), "base64").toString("utf8");
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) return null;
    throw error;
  }
}

export type PublishResult = {
  sha: string;
  url: string;
  /** true when nothing changed — no commit was created */
  unchanged: boolean;
};

export type FileToCommit = { path: string; content: Buffer | string };

/**
 * One atomic commit on main: upsert `files`, delete `deletions`, nothing else.
 * Used by content publish (JSON files + removed gallery images) and by photo
 * upload (original + avif/webp variants).
 */
export async function commitFiles(
  files: FileToCommit[],
  deletions: string[],
  message: string
): Promise<PublishResult> {
  const { parentSha, baseTree } = await getHead();

  const entries: { path: string; mode: string; type: string; sha: string | null }[] = [];

  // Blob creation is independent per file — upload them in parallel, keep order.
  entries.push(
    ...(await Promise.all(
      files.map(async (file) => {
        const base64 = Buffer.isBuffer(file.content)
          ? file.content.toString("base64")
          : Buffer.from(file.content, "utf8").toString("base64");
        const blob = await gh<{ sha: string }>(`/repos/${REPO}/git/blobs`, {
          method: "POST",
          body: JSON.stringify({ content: base64, encoding: "base64" }),
        });
        return { path: file.path, mode: "100644", type: "blob", sha: blob.sha };
      })
    ))
  );

  // sha: null removes the path from the tree (GitHub treats that as a delete).
  for (const path of deletions) {
    entries.push({ path, mode: "100644", type: "blob", sha: null });
  }

  if (entries.length === 0) {
    return { sha: parentSha, url: `https://github.com/${REPO}/commit/${parentSha}`, unchanged: true };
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

  const commit = await gh<{ sha: string }>(`/repos/${REPO}/git/commits`, {
    method: "POST",
    body: JSON.stringify({ message, tree: tree.sha, parents: [parentSha] }),
  });

  // Without force: a concurrent write wins with a 422 instead of being overwritten.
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

const FILES: { key: keyof ContentBundle; path: string }[] = [
  { key: "site", path: "content/site.json" },
  { key: "about", path: "content/about.json" },
  { key: "masterclasses", path: "content/masterclasses.json" },
  { key: "gallery", path: "content/gallery.json" },
  { key: "videos", path: "content/videos.json" },
  { key: "articles", path: "content/articles.json" },
  { key: "theme", path: "content/theme.json" },
];

const serialize = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

/** Image files of one gallery item: the original plus its opt variants. */
const isGalleryAsset = (path: string, id: string) =>
  path === `public/${id}.jpg` || path.startsWith(`public/opt/${id}-`);

/** Image files of gallery items that are in main but not in the new content. */
async function galleryDeletions(content: ContentBundle): Promise<string[]> {
  const old = await readRepoFile("content/gallery.json");
  if (!old) return [];

  let oldIds: string[] = [];
  try {
    const parsed = JSON.parse(old) as { items?: { id?: unknown }[] };
    oldIds = (parsed.items ?? [])
      .map((item) => item.id)
      .filter((id): id is string => typeof id === "string");
  } catch {
    return [];
  }

  const newIds = new Set(content.gallery.items.map((item) => item.id));
  const removed = oldIds.filter((id) => !newIds.has(id));
  if (removed.length === 0) return [];

  const { baseTree } = await getHead();
  const paths = await listTree(baseTree);
  return paths.filter((path) => removed.some((id) => isGalleryAsset(path, id)));
}

export async function publishContent(
  content: ContentBundle,
  message: string
): Promise<PublishResult> {
  const deletions = await galleryDeletions(content);
  const files = FILES.map(({ key, path }) => ({ path, content: serialize(content[key]) }));
  return commitFiles(files, deletions, message);
}

/**
 * Next free `gallery-NN` id, read from the repo tree (and the committed gallery
 * content as a second source) so an id is never reused while old files could
 * still be referenced.
 */
export async function nextGalleryId(): Promise<string> {
  const { baseTree } = await getHead();
  const paths = await listTree(baseTree);

  let max = 0;
  for (const path of paths) {
    const match = path.match(/^public\/gallery-(\d+)\.jpg$/);
    if (match) max = Math.max(max, Number(match[1]));
  }

  const committed = await readRepoFile("content/gallery.json");
  if (committed) {
    try {
      const parsed = JSON.parse(committed) as { items?: { id?: unknown }[] };
      for (const item of parsed.items ?? []) {
        const match = String(item.id).match(/^gallery-(\d+)$/);
        if (match) max = Math.max(max, Number(match[1]));
      }
    } catch {
      // a malformed committed gallery must not block uploads
    }
  }

  return `gallery-${String(max + 1).padStart(2, "0")}`;
}
