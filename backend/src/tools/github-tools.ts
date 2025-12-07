import { tool } from 'ai';
import { z } from 'zod';
import { Octokit } from 'octokit';

// GitHub client - initialized per session with user's token
let octokit: Octokit | null = null;
let currentRepo: { owner: string; repo: string } | null = null;

/**
 * Initialize GitHub client with user's personal access token
 */
export function initGitHub(token: string) {
  octokit = new Octokit({ auth: token });
}

/**
 * Set the current working repository
 */
export function setCurrentRepo(owner: string, repo: string) {
  currentRepo = { owner, repo };
}

/**
 * Get current GitHub client
 */
export function getOctokit(): Octokit | null {
  return octokit;
}

/**
 * Check if GitHub is connected
 */
export function isGitHubConnected(): boolean {
  return octokit !== null;
}

// Tool: Connect to GitHub
export const connectGitHubTool = tool({
  description: 'Connect to GitHub using a personal access token. Required before using other GitHub tools.',
  parameters: z.object({
    token: z.string().describe('GitHub personal access token with repo scope'),
  }),
  execute: async ({ token }) => {
    try {
      initGitHub(token);

      // Verify the token works
      const { data: user } = await octokit!.rest.users.getAuthenticated();

      return {
        success: true,
        message: `Connected to GitHub as ${user.login}`,
        username: user.login,
        name: user.name,
      };
    } catch (error) {
      octokit = null;
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to connect to GitHub',
      };
    }
  },
});

// Tool: List repositories
export const listReposTool = tool({
  description: 'List GitHub repositories accessible to the authenticated user',
  parameters: z.object({
    type: z.enum(['all', 'owner', 'public', 'private', 'member']).optional()
      .describe('Type of repositories to list'),
    perPage: z.number().optional().describe('Number of repos per page (max 100)'),
  }),
  execute: async ({ type = 'all', perPage = 30 }) => {
    if (!octokit) {
      return { success: false, error: 'Not connected to GitHub. Use connectGitHub first.' };
    }

    try {
      const { data: repos } = await octokit.rest.repos.listForAuthenticatedUser({
        type,
        per_page: perPage,
        sort: 'updated',
      });

      return {
        success: true,
        count: repos.length,
        repositories: repos.map(repo => ({
          name: repo.name,
          fullName: repo.full_name,
          owner: repo.owner.login,
          private: repo.private,
          description: repo.description,
          defaultBranch: repo.default_branch,
          url: repo.html_url,
        })),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to list repositories',
      };
    }
  },
});

// Tool: Select repository to work with
export const selectRepoTool = tool({
  description: 'Select a GitHub repository to work with. Required before reading/writing files.',
  parameters: z.object({
    owner: z.string().describe('Repository owner (username or organization)'),
    repo: z.string().describe('Repository name'),
  }),
  execute: async ({ owner, repo }) => {
    if (!octokit) {
      return { success: false, error: 'Not connected to GitHub. Use connectGitHub first.' };
    }

    try {
      // Verify repo exists and is accessible
      const { data: repository } = await octokit.rest.repos.get({ owner, repo });

      setCurrentRepo(owner, repo);

      return {
        success: true,
        message: `Now working with ${repository.full_name}`,
        repository: {
          name: repository.name,
          fullName: repository.full_name,
          owner: repository.owner.login,
          private: repository.private,
          defaultBranch: repository.default_branch,
          description: repository.description,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to select repository',
      };
    }
  },
});

// Tool: Read file from GitHub
export const readGitHubFileTool = tool({
  description: 'Read a file from the current GitHub repository',
  parameters: z.object({
    path: z.string().describe('Path to the file in the repository'),
    branch: z.string().optional().describe('Branch to read from (defaults to main branch)'),
  }),
  execute: async ({ path, branch }) => {
    if (!octokit) {
      return { success: false, error: 'Not connected to GitHub. Use connectGitHub first.' };
    }
    if (!currentRepo) {
      return { success: false, error: 'No repository selected. Use selectRepo first.' };
    }

    try {
      const { data } = await octokit.rest.repos.getContent({
        owner: currentRepo.owner,
        repo: currentRepo.repo,
        path,
        ref: branch,
      });

      if (Array.isArray(data)) {
        return {
          success: false,
          error: 'Path is a directory, not a file. Use listDirectory instead.',
        };
      }

      if (data.type !== 'file') {
        return {
          success: false,
          error: `Path is a ${data.type}, not a file`,
        };
      }

      // Decode base64 content
      const content = Buffer.from(data.content, 'base64').toString('utf-8');

      return {
        success: true,
        path: data.path,
        content,
        sha: data.sha,
        size: data.size,
      };
    } catch (error) {
      return {
        success: false,
        path,
        error: error instanceof Error ? error.message : 'Failed to read file',
      };
    }
  },
});

// Tool: Write/update file on GitHub
export const writeGitHubFileTool = tool({
  description: 'Create or update a file in the current GitHub repository',
  parameters: z.object({
    path: z.string().describe('Path to the file in the repository'),
    content: z.string().describe('Content to write to the file'),
    message: z.string().describe('Commit message'),
    branch: z.string().optional().describe('Branch to write to (defaults to main branch)'),
    sha: z.string().optional().describe('SHA of the file being replaced (required for updates)'),
  }),
  execute: async ({ path, content, message, branch, sha }) => {
    if (!octokit) {
      return { success: false, error: 'Not connected to GitHub. Use connectGitHub first.' };
    }
    if (!currentRepo) {
      return { success: false, error: 'No repository selected. Use selectRepo first.' };
    }

    try {
      // If no SHA provided, try to get it (for updates)
      let fileSha = sha;
      if (!fileSha) {
        try {
          const { data: existingFile } = await octokit.rest.repos.getContent({
            owner: currentRepo.owner,
            repo: currentRepo.repo,
            path,
            ref: branch,
          });
          if (!Array.isArray(existingFile) && existingFile.type === 'file') {
            fileSha = existingFile.sha;
          }
        } catch {
          // File doesn't exist, that's fine for creates
        }
      }

      const { data } = await octokit.rest.repos.createOrUpdateFileContents({
        owner: currentRepo.owner,
        repo: currentRepo.repo,
        path,
        message,
        content: Buffer.from(content).toString('base64'),
        branch,
        sha: fileSha,
      });

      return {
        success: true,
        path: data.content?.path,
        sha: data.content?.sha,
        commitSha: data.commit.sha,
        commitUrl: data.commit.html_url,
        message: `File ${fileSha ? 'updated' : 'created'} successfully`,
      };
    } catch (error) {
      return {
        success: false,
        path,
        error: error instanceof Error ? error.message : 'Failed to write file',
      };
    }
  },
});

// Tool: List directory contents on GitHub
export const listGitHubDirectoryTool = tool({
  description: 'List contents of a directory in the current GitHub repository',
  parameters: z.object({
    path: z.string().optional().describe('Path to the directory (empty for root)'),
    branch: z.string().optional().describe('Branch to list from'),
  }),
  execute: async ({ path = '', branch }) => {
    if (!octokit) {
      return { success: false, error: 'Not connected to GitHub. Use connectGitHub first.' };
    }
    if (!currentRepo) {
      return { success: false, error: 'No repository selected. Use selectRepo first.' };
    }

    try {
      const { data } = await octokit.rest.repos.getContent({
        owner: currentRepo.owner,
        repo: currentRepo.repo,
        path,
        ref: branch,
      });

      if (!Array.isArray(data)) {
        return {
          success: false,
          error: 'Path is a file, not a directory',
        };
      }

      return {
        success: true,
        path: path || '/',
        entries: data.map(item => ({
          name: item.name,
          path: item.path,
          type: item.type,
          size: item.size,
          sha: item.sha,
        })),
      };
    } catch (error) {
      return {
        success: false,
        path,
        error: error instanceof Error ? error.message : 'Failed to list directory',
      };
    }
  },
});

// Tool: Search code in repository
export const searchGitHubCodeTool = tool({
  description: 'Search for code in the current GitHub repository',
  parameters: z.object({
    query: z.string().describe('Search query'),
    perPage: z.number().optional().describe('Results per page (max 100)'),
  }),
  execute: async ({ query, perPage = 30 }) => {
    if (!octokit) {
      return { success: false, error: 'Not connected to GitHub. Use connectGitHub first.' };
    }
    if (!currentRepo) {
      return { success: false, error: 'No repository selected. Use selectRepo first.' };
    }

    try {
      const { data } = await octokit.rest.search.code({
        q: `${query} repo:${currentRepo.owner}/${currentRepo.repo}`,
        per_page: perPage,
      });

      return {
        success: true,
        totalCount: data.total_count,
        results: data.items.map(item => ({
          name: item.name,
          path: item.path,
          sha: item.sha,
          url: item.html_url,
        })),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to search code',
      };
    }
  },
});

// Tool: Create a new branch
export const createBranchTool = tool({
  description: 'Create a new branch in the current GitHub repository',
  parameters: z.object({
    branchName: z.string().describe('Name for the new branch'),
    fromBranch: z.string().optional().describe('Branch to create from (defaults to default branch)'),
  }),
  execute: async ({ branchName, fromBranch }) => {
    if (!octokit) {
      return { success: false, error: 'Not connected to GitHub. Use connectGitHub first.' };
    }
    if (!currentRepo) {
      return { success: false, error: 'No repository selected. Use selectRepo first.' };
    }

    try {
      // Get the SHA of the source branch
      const { data: repo } = await octokit.rest.repos.get({
        owner: currentRepo.owner,
        repo: currentRepo.repo,
      });

      const sourceBranch = fromBranch || repo.default_branch;

      const { data: ref } = await octokit.rest.git.getRef({
        owner: currentRepo.owner,
        repo: currentRepo.repo,
        ref: `heads/${sourceBranch}`,
      });

      // Create the new branch
      await octokit.rest.git.createRef({
        owner: currentRepo.owner,
        repo: currentRepo.repo,
        ref: `refs/heads/${branchName}`,
        sha: ref.object.sha,
      });

      return {
        success: true,
        branchName,
        fromBranch: sourceBranch,
        sha: ref.object.sha,
        message: `Branch '${branchName}' created from '${sourceBranch}'`,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create branch',
      };
    }
  },
});

// Tool: Create a pull request
export const createPullRequestTool = tool({
  description: 'Create a pull request in the current GitHub repository',
  parameters: z.object({
    title: z.string().describe('Title of the pull request'),
    body: z.string().describe('Description of the pull request'),
    head: z.string().describe('Branch containing changes'),
    base: z.string().optional().describe('Branch to merge into (defaults to default branch)'),
  }),
  execute: async ({ title, body, head, base }) => {
    if (!octokit) {
      return { success: false, error: 'Not connected to GitHub. Use connectGitHub first.' };
    }
    if (!currentRepo) {
      return { success: false, error: 'No repository selected. Use selectRepo first.' };
    }

    try {
      const { data: repo } = await octokit.rest.repos.get({
        owner: currentRepo.owner,
        repo: currentRepo.repo,
      });

      const { data: pr } = await octokit.rest.pulls.create({
        owner: currentRepo.owner,
        repo: currentRepo.repo,
        title,
        body,
        head,
        base: base || repo.default_branch,
      });

      return {
        success: true,
        number: pr.number,
        title: pr.title,
        url: pr.html_url,
        state: pr.state,
        message: `Pull request #${pr.number} created`,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create pull request',
      };
    }
  },
});

// Export all GitHub tools
export const githubTools = {
  connectGitHub: connectGitHubTool,
  listRepos: listReposTool,
  selectRepo: selectRepoTool,
  readFile: readGitHubFileTool,
  writeFile: writeGitHubFileTool,
  listDirectory: listGitHubDirectoryTool,
  searchCode: searchGitHubCodeTool,
  createBranch: createBranchTool,
  createPullRequest: createPullRequestTool,
};
