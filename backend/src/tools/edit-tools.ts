import { tool } from 'ai';
import { z } from 'zod';
import * as fs from 'fs/promises';
import * as path from 'path';

export const editFileTool = tool({
  description: 'Edit a file by replacing specific text content. Performs exact string replacement.',
  parameters: z.object({
    path: z.string().describe('The absolute or relative path to the file to edit'),
    search: z.string().describe('The exact text to search for and replace'),
    replace: z.string().describe('The text to replace the searched text with'),
    replaceAll: z.boolean().optional().describe('Whether to replace all occurrences (default: false, replaces only first occurrence)'),
  }),
  execute: async ({ path: filePath, search, replace, replaceAll = false }) => {
    try {
      const absolutePath = path.resolve(filePath);

      // Read the current file content
      const content = await fs.readFile(absolutePath, 'utf-8');

      // Check if search text exists
      if (!content.includes(search)) {
        return {
          success: false,
          path: absolutePath,
          error: 'Search text not found in file',
          searchText: search.substring(0, 100) + (search.length > 100 ? '...' : ''),
        };
      }

      // Perform replacement
      let newContent: string;
      let occurrences: number;

      if (replaceAll) {
        const matches = content.split(search).length - 1;
        newContent = content.split(search).join(replace);
        occurrences = matches;
      } else {
        newContent = content.replace(search, replace);
        occurrences = 1;
      }

      // Write the modified content back
      await fs.writeFile(absolutePath, newContent, 'utf-8');

      return {
        success: true,
        path: absolutePath,
        occurrences,
        replaceAll,
        preview: {
          before: search.substring(0, 100) + (search.length > 100 ? '...' : ''),
          after: replace.substring(0, 100) + (replace.length > 100 ? '...' : ''),
        },
      };
    } catch (error) {
      return {
        success: false,
        path: filePath,
        error: error instanceof Error ? error.message : 'Unknown error editing file',
      };
    }
  },
});

export const deleteFileTool = tool({
  description: 'Delete a file at the specified path',
  parameters: z.object({
    path: z.string().describe('The absolute or relative path to the file to delete'),
  }),
  execute: async ({ path: filePath }) => {
    try {
      const absolutePath = path.resolve(filePath);

      // Check if file exists
      await fs.access(absolutePath);

      // Delete the file
      await fs.unlink(absolutePath);

      return {
        success: true,
        path: absolutePath,
        message: 'File deleted successfully',
      };
    } catch (error) {
      return {
        success: false,
        path: filePath,
        error: error instanceof Error ? error.message : 'Unknown error deleting file',
      };
    }
  },
});

export const createDirectoryTool = tool({
  description: 'Create a new directory at the specified path. Creates parent directories if they do not exist.',
  parameters: z.object({
    path: z.string().describe('The absolute or relative path to the directory to create'),
  }),
  execute: async ({ path: dirPath }) => {
    try {
      const absolutePath = path.resolve(dirPath);

      // Create directory and any necessary parent directories
      await fs.mkdir(absolutePath, { recursive: true });

      return {
        success: true,
        path: absolutePath,
        message: 'Directory created successfully',
      };
    } catch (error) {
      return {
        success: false,
        path: dirPath,
        error: error instanceof Error ? error.message : 'Unknown error creating directory',
      };
    }
  },
});

export const editTools = {
  editFile: editFileTool,
  deleteFile: deleteFileTool,
  createDirectory: createDirectoryTool,
};
