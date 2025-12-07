import { CoreTool } from 'ai';
import { fileTools } from './file-tools.js';
import { shellTools } from './shell-tools.js';
import { editTools } from './edit-tools.js';
import { githubTools } from './github-tools.js';
import { SubagentType } from '../agents/types.js';

export { fileTools, shellTools, editTools, githubTools };

// Tool registry for different subagent types
// Now using GitHub tools for remote repository access
export function getToolsForSubagent(type: SubagentType): Record<string, CoreTool> {
  switch (type) {
    case 'file-explorer':
      return {
        readFile: githubTools.readFile,
        listDirectory: githubTools.listDirectory,
        searchCode: githubTools.searchCode,
        listRepos: githubTools.listRepos,
        selectRepo: githubTools.selectRepo,
      };

    case 'code-editor':
      return {
        readFile: githubTools.readFile,
        writeFile: githubTools.writeFile,
        listDirectory: githubTools.listDirectory,
        createBranch: githubTools.createBranch,
        createPullRequest: githubTools.createPullRequest,
      };

    case 'shell-executor':
      // Shell commands still run locally on the server
      // This could be extended to use GitHub Actions in the future
      return {
        executeCommand: shellTools.executeCommand,
        readFile: fileTools.readFile,
        listDirectory: fileTools.listDirectory,
      };

    case 'researcher':
      return {
        readFile: githubTools.readFile,
        searchCode: githubTools.searchCode,
        listDirectory: githubTools.listDirectory,
        listRepos: githubTools.listRepos,
      };

    default:
      return {};
  }
}

// All available tools (for reference or advanced usage)
export const allTools: Record<string, CoreTool> = {
  ...fileTools,
  ...shellTools,
  ...editTools,
  ...githubTools,
};

// Tool descriptions for the orchestrator's spawn_subagent tool
export const subagentDescriptions: Record<SubagentType, string> = {
  'file-explorer': 'Specialized in exploring GitHub repositories, reading files, and searching for code. Use for discovering project structure, finding files, or reading configurations.',
  'code-editor': 'Specialized in creating, editing, and modifying files in GitHub repositories. Use for writing new code, updating existing files, creating branches, and opening pull requests.',
  'shell-executor': 'Specialized in executing shell commands on the server. Use for running build tools, tests, or other terminal-based operations.',
  'researcher': 'Specialized in researching and analyzing GitHub repositories. Use for understanding code patterns, searching code, or gathering information from multiple files.',
};
