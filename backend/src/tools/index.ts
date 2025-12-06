import { CoreTool } from 'ai';
import { fileTools } from './file-tools.js';
import { shellTools } from './shell-tools.js';
import { editTools } from './edit-tools.js';
import { SubagentType } from '../agents/types.js';

export { fileTools, shellTools, editTools };

// Tool registry for different subagent types
export function getToolsForSubagent(type: SubagentType): Record<string, CoreTool> {
  switch (type) {
    case 'file-explorer':
      return {
        readFile: fileTools.readFile,
        listDirectory: fileTools.listDirectory,
        searchFiles: fileTools.searchFiles,
      };

    case 'code-editor':
      return {
        readFile: fileTools.readFile,
        writeFile: fileTools.writeFile,
        editFile: editTools.editFile,
        deleteFile: editTools.deleteFile,
        createDirectory: editTools.createDirectory,
        listDirectory: fileTools.listDirectory,
      };

    case 'shell-executor':
      return {
        executeCommand: shellTools.executeCommand,
        readFile: fileTools.readFile,
        listDirectory: fileTools.listDirectory,
      };

    case 'researcher':
      return {
        readFile: fileTools.readFile,
        searchFiles: fileTools.searchFiles,
        listDirectory: fileTools.listDirectory,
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
};

// Tool descriptions for the orchestrator's spawn_subagent tool
export const subagentDescriptions: Record<SubagentType, string> = {
  'file-explorer': 'Specialized in exploring file systems, reading files, and searching for files and patterns. Use for discovering project structure, finding files, or reading configurations.',
  'code-editor': 'Specialized in creating, editing, and modifying files. Use for writing new code, updating existing files, refactoring, or any file manipulation tasks.',
  'shell-executor': 'Specialized in executing shell commands. Use for running build tools, tests, git commands, npm/yarn operations, or any terminal-based operations.',
  'researcher': 'Specialized in researching and analyzing codebases. Use for understanding code patterns, analyzing dependencies, or gathering information from multiple files.',
};
