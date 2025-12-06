import { tool } from 'ai';
import { z } from 'zod';
import * as fs from 'fs/promises';
import * as path from 'path';

export const readFileTool = tool({
  description: 'Read the contents of a file at the specified path',
  parameters: z.object({
    path: z.string().describe('The absolute or relative path to the file to read'),
  }),
  execute: async ({ path: filePath }) => {
    try {
      const absolutePath = path.resolve(filePath);
      const content = await fs.readFile(absolutePath, 'utf-8');
      return {
        success: true,
        path: absolutePath,
        content,
        size: content.length,
      };
    } catch (error) {
      return {
        success: false,
        path: filePath,
        error: error instanceof Error ? error.message : 'Unknown error reading file',
      };
    }
  },
});

export const writeFileTool = tool({
  description: 'Write content to a file at the specified path. Creates the file if it does not exist, overwrites if it does.',
  parameters: z.object({
    path: z.string().describe('The absolute or relative path to the file to write'),
    content: z.string().describe('The content to write to the file'),
  }),
  execute: async ({ path: filePath, content }) => {
    try {
      const absolutePath = path.resolve(filePath);
      const dir = path.dirname(absolutePath);

      // Ensure directory exists
      await fs.mkdir(dir, { recursive: true });

      // Write the file
      await fs.writeFile(absolutePath, content, 'utf-8');

      return {
        success: true,
        path: absolutePath,
        bytesWritten: content.length,
      };
    } catch (error) {
      return {
        success: false,
        path: filePath,
        error: error instanceof Error ? error.message : 'Unknown error writing file',
      };
    }
  },
});

export const listDirectoryTool = tool({
  description: 'List all files and directories in the specified directory',
  parameters: z.object({
    path: z.string().describe('The absolute or relative path to the directory to list'),
    recursive: z.boolean().optional().describe('Whether to list files recursively (default: false)'),
  }),
  execute: async ({ path: dirPath, recursive = false }) => {
    try {
      const absolutePath = path.resolve(dirPath);

      if (!recursive) {
        const entries = await fs.readdir(absolutePath, { withFileTypes: true });
        const items = await Promise.all(
          entries.map(async (entry) => {
            const fullPath = path.join(absolutePath, entry.name);
            const stats = await fs.stat(fullPath);
            return {
              name: entry.name,
              path: fullPath,
              type: entry.isDirectory() ? 'directory' : 'file',
              size: stats.size,
              modified: stats.mtime.toISOString(),
            };
          })
        );

        return {
          success: true,
          path: absolutePath,
          items,
          count: items.length,
        };
      } else {
        // Recursive listing
        const items: Array<{
          name: string;
          path: string;
          type: 'file' | 'directory';
          size: number;
          modified: string;
        }> = [];

        async function walk(dir: string) {
          const entries = await fs.readdir(dir, { withFileTypes: true });

          for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            const stats = await fs.stat(fullPath);

            items.push({
              name: entry.name,
              path: fullPath,
              type: entry.isDirectory() ? 'directory' : 'file',
              size: stats.size,
              modified: stats.mtime.toISOString(),
            });

            if (entry.isDirectory()) {
              await walk(fullPath);
            }
          }
        }

        await walk(absolutePath);

        return {
          success: true,
          path: absolutePath,
          items,
          count: items.length,
        };
      }
    } catch (error) {
      return {
        success: false,
        path: dirPath,
        error: error instanceof Error ? error.message : 'Unknown error listing directory',
      };
    }
  },
});

export const searchFilesTool = tool({
  description: 'Search for files matching a pattern in the specified directory. Supports glob patterns.',
  parameters: z.object({
    directory: z.string().describe('The directory to search in'),
    pattern: z.string().describe('The search pattern (can be a glob pattern like *.ts or a substring to match in filenames)'),
    includeContent: z.boolean().optional().describe('Whether to include file content in results (default: false)'),
  }),
  execute: async ({ directory, pattern, includeContent = false }) => {
    try {
      const absolutePath = path.resolve(directory);
      const matchingFiles: Array<{
        path: string;
        name: string;
        size: number;
        content?: string;
      }> = [];

      async function search(dir: string) {
        const entries = await fs.readdir(dir, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);

          // Skip node_modules and hidden directories
          if (entry.isDirectory() && (entry.name === 'node_modules' || entry.name.startsWith('.'))) {
            continue;
          }

          if (entry.isFile()) {
            // Simple pattern matching (contains or glob-like)
            const matches = pattern.includes('*')
              ? new RegExp('^' + pattern.replace(/\*/g, '.*') + '$').test(entry.name)
              : entry.name.includes(pattern);

            if (matches) {
              const stats = await fs.stat(fullPath);
              const fileInfo: {
                path: string;
                name: string;
                size: number;
                content?: string;
              } = {
                path: fullPath,
                name: entry.name,
                size: stats.size,
              };

              if (includeContent) {
                try {
                  fileInfo.content = await fs.readFile(fullPath, 'utf-8');
                } catch {
                  fileInfo.content = '[Binary file or read error]';
                }
              }

              matchingFiles.push(fileInfo);
            }
          } else if (entry.isDirectory()) {
            await search(fullPath);
          }
        }
      }

      await search(absolutePath);

      return {
        success: true,
        directory: absolutePath,
        pattern,
        matches: matchingFiles,
        count: matchingFiles.length,
      };
    } catch (error) {
      return {
        success: false,
        directory,
        error: error instanceof Error ? error.message : 'Unknown error searching files',
      };
    }
  },
});

export const fileTools = {
  readFile: readFileTool,
  writeFile: writeFileTool,
  listDirectory: listDirectoryTool,
  searchFiles: searchFilesTool,
};
