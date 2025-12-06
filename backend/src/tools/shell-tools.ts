import { tool } from 'ai';
import { z } from 'zod';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export const executeCommandTool = tool({
  description: 'Execute a shell command and return its output. Use with caution as this can execute arbitrary commands.',
  parameters: z.object({
    command: z.string().describe('The shell command to execute'),
    cwd: z.string().optional().describe('The working directory to execute the command in (optional)'),
    timeout: z.number().optional().describe('Timeout in milliseconds (default: 30000)'),
  }),
  execute: async ({ command, cwd, timeout = 30000 }) => {
    try {
      const options: { cwd?: string; timeout: number; maxBuffer: number } = {
        timeout,
        maxBuffer: 1024 * 1024 * 10, // 10MB buffer
      };

      if (cwd) {
        options.cwd = cwd;
      }

      const startTime = Date.now();
      const { stdout, stderr } = await execAsync(command, options);
      const executionTime = Date.now() - startTime;

      return {
        success: true,
        command,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        exitCode: 0,
        executionTime,
        cwd: cwd || process.cwd(),
      };
    } catch (error: any) {
      return {
        success: false,
        command,
        stdout: error.stdout?.trim() || '',
        stderr: error.stderr?.trim() || '',
        exitCode: error.code || 1,
        error: error.message,
        cwd: cwd || process.cwd(),
      };
    }
  },
});

export const shellTools = {
  executeCommand: executeCommandTool,
};
