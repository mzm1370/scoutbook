import { Injectable } from '@nestjs/common';
import type {
  GithubApiClient,
  GithubCommitFile,
  GithubRepoRef,
  GithubSyncResult,
} from '@api/docs-sync/github/github-api.client.js';

type GhJson = Record<string, unknown>;

@Injectable()
export class FetchGithubApiClient implements GithubApiClient {
  async openDocsPr(input: {
    token: string;
    repo: GithubRepoRef;
    branch: string;
    files: GithubCommitFile[];
    commitMessage: string;
    prTitle: string;
    prBody: string;
  }): Promise<GithubSyncResult> {
    const { token, repo, branch, files, commitMessage, prTitle, prBody } =
      input;
    const base = `https://api.github.com/repos/${repo.owner}/${repo.repo}`;
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'scoutbook-docs-sync',
    };

    const repoInfo = await this.getJson(`${base}`, headers);
    const defaultBranch =
      typeof repoInfo.default_branch === 'string'
        ? repoInfo.default_branch
        : 'main';

    let baseSha = await this.tryResolveBranchSha(
      base,
      headers,
      defaultBranch,
    );
    if (!baseSha) {
      // Empty GitHub repos have no refs — seed README on default branch, then PR.
      await this.bootstrapEmptyRepo({
        base,
        headers,
        defaultBranch,
      });
      baseSha = await this.tryResolveBranchSha(base, headers, defaultBranch);
    }
    if (!baseSha) {
      throw new Error('Could not resolve default branch SHA');
    }

    await this.request(`${base}/git/refs`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ref: `refs/heads/${branch}`,
        sha: baseSha,
      }),
    });

    for (const file of files) {
      await this.upsertFile({
        base,
        headers,
        branch,
        path: file.path,
        content: file.content,
        message: commitMessage,
      });
    }

    const pr = await this.postJson(`${base}/pulls`, headers, {
      title: prTitle,
      head: branch,
      base: defaultBranch,
      body: prBody,
    });
    const prUrl =
      typeof pr.html_url === 'string' ? pr.html_url : `${base}/pulls`;

    return {
      prUrl,
      branch,
      filesWritten: files.length,
    };
  }

  /** Returns tip SHA or null when the branch does not exist (empty repo → 404/409). */
  private async tryResolveBranchSha(
    base: string,
    headers: Record<string, string>,
    branch: string,
  ): Promise<string | null> {
    try {
      const ref = await this.getJson(
        `${base}/git/ref/heads/${encodeURIComponent(branch)}`,
        headers,
      );
      const sha = (ref.object as GhJson | undefined)?.sha;
      return typeof sha === 'string' ? sha : null;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (
        msg.includes('GitHub API 404') ||
        msg.includes('GitHub API 409') ||
        msg.includes('Git Repository is empty')
      ) {
        return null;
      }
      throw error;
    }
  }

  private async bootstrapEmptyRepo(input: {
    base: string;
    headers: Record<string, string>;
    defaultBranch: string;
  }): Promise<void> {
    const { base, headers, defaultBranch } = input;
    await this.request(
      `${base}/contents/${encodeURIComponent('README.md')}`,
      {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'chore: initial commit (Scoutbook docs sync bootstrap)',
          content: Buffer.from(
            '# Repository\n\nInitialized so Scoutbook can open docs-sync PRs.\n',
            'utf8',
          ).toString('base64'),
          branch: defaultBranch,
        }),
      },
    );
  }

  private async upsertFile(input: {
    base: string;
    headers: Record<string, string>;
    branch: string;
    path: string;
    content: string;
    message: string;
  }): Promise<void> {
    const { base, headers, branch, path, content, message } = input;
    let sha: string | undefined;
    try {
      const existing = await this.getJson(
        `${base}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`,
        headers,
      );
      if (typeof existing.sha === 'string') sha = existing.sha;
    } catch {
      // file does not exist yet
    }

    await this.request(
      `${base}/contents/${path.split('/').map(encodeURIComponent).join('/')}`,
      {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          content: Buffer.from(content, 'utf8').toString('base64'),
          branch,
          ...(sha ? { sha } : {}),
        }),
      },
    );
  }

  private async getJson(
    url: string,
    headers: Record<string, string>,
  ): Promise<GhJson> {
    const res = await this.request(url, { method: 'GET', headers });
    return (await res.json()) as GhJson;
  }

  private async postJson(
    url: string,
    headers: Record<string, string>,
    body: unknown,
  ): Promise<GhJson> {
    const res = await this.request(url, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return (await res.json()) as GhJson;
  }

  private async request(url: string, init: RequestInit): Promise<Response> {
    const res = await fetch(url, init);
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`GitHub API ${res.status}: ${text.slice(0, 300)}`);
    }
    return res;
  }
}
