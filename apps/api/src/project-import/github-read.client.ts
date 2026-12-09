import { BadRequestException, Injectable } from '@nestjs/common';
import type {
  GhContentItem,
  GhRepoMeta,
} from '@api/project-import/heuristics.js';

@Injectable()
export class GithubReadClient {
  async fetchRepo(
    owner: string,
    repo: string,
    token: string | null,
  ): Promise<GhRepoMeta> {
    return this.getJson(
      `https://api.github.com/repos/${owner}/${repo}`,
      token,
    ) as Promise<GhRepoMeta>;
  }

  async fetchRootContents(
    owner: string,
    repo: string,
    token: string | null,
  ): Promise<GhContentItem[]> {
    const data = await this.getJson(
      `https://api.github.com/repos/${owner}/${repo}/contents/`,
      token,
    );
    if (!Array.isArray(data)) {
      throw new BadRequestException('GitHub root contents response was not a list');
    }
    return data as GhContentItem[];
  }

  async fetchFileText(
    owner: string,
    repo: string,
    path: string,
    token: string | null,
  ): Promise<string | null> {
    try {
      const data = (await this.getJson(
        `https://api.github.com/repos/${owner}/${repo}/contents/${path
          .split('/')
          .map(encodeURIComponent)
          .join('/')}`,
        token,
      )) as { content?: string; encoding?: string };
      if (
        typeof data.content === 'string' &&
        (data.encoding === 'base64' || !data.encoding)
      ) {
        return Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString(
          'utf8',
        );
      }
      return null;
    } catch {
      return null;
    }
  }

  private async getJson(
    url: string,
    token: string | null,
  ): Promise<unknown> {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'scoutbook-project-import',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(url, { headers });
    if (res.status === 404) {
      throw new BadRequestException(
        'GitHub repository not found (or private without Docs Sync token)',
      );
    }
    if (res.status === 401 || res.status === 403) {
      const body = await res.text().catch(() => '');
      throw new BadRequestException(
        `GitHub access denied (${res.status}). Configure Docs Sync token for private repos.${body ? ` ${body.slice(0, 120)}` : ''}`,
      );
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new BadRequestException(
        `GitHub API error (${res.status})${body ? `: ${body.slice(0, 160)}` : ''}`,
      );
    }
    return res.json();
  }
}
