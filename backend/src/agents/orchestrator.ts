import { anthropic } from '@ai-sdk/anthropic';
import { generateText, CoreMessage, tool } from 'ai';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { SubagentManager } from './subagent.js';
import { SubagentType, ReducedContext } from './types.js';
import { streamingManager } from '../streaming/manager.js';
import { subagentDescriptions } from '../tools/index.js';

const ORCHESTRATOR_MODEL = process.env.ORCHESTRATOR_MODEL || 'claude-opus-4-5-20251101';
const MAX_ORCHESTRATOR_STEPS = 20;

interface OrchestratorConfig {
  sessionId?: string;
  workingDirectory?: string;
}

/**
 * Main Orchestrator Agent
 * Manages context, delegates tasks to subagents, and coordinates overall execution
 */
export class Orchestrator {
  private id: string;
  private sessionId: string;
  private subagentManager: SubagentManager;
  private messages: CoreMessage[] = [];
  private subagentResults: ReducedContext[] = [];
  private workingDirectory: string;

  constructor(config: OrchestratorConfig = {}) {
    this.id = 'orchestrator';
    this.sessionId = config.sessionId || uuidv4();
    this.subagentManager = new SubagentManager(this.sessionId);
    this.workingDirectory = config.workingDirectory || process.cwd();
  }

  /**
   * Get the system prompt for the orchestrator
   */
  private getSystemPrompt(): string {
    return `You are the Orchestrator Agent in the Agentic Codex system - an advanced AI coding assistant.

Your role is to:
1. Understand user requests and break them down into tasks
2. Delegate tasks to specialized subagents
3. Coordinate multiple subagents to accomplish complex goals
4. Maintain context and track progress
5. Synthesize results from subagents into coherent responses

AVAILABLE SUBAGENTS:
${Object.entries(subagentDescriptions)
  .map(([type, desc]) => `- ${type}: ${desc}`)
  .join('\n')}

WORKING DIRECTORY: ${this.workingDirectory}

GUIDELINES:
1. Break complex tasks into smaller, focused subtasks for subagents
2. Use the appropriate subagent type for each task
3. Provide clear, specific instructions to subagents
4. Review subagent results and determine next steps
5. If a subagent fails, analyze why and try a different approach
6. Synthesize information from multiple subagents when needed
7. Always provide helpful, complete responses to the user

TOOL USAGE:
- Use spawn_subagent to delegate tasks to specialized subagents
- Subagent results are automatically reduced to key information
- You can spawn multiple subagents in sequence or as needed
- Each subagent runs independently with its own tools

Remember: You are the coordinator, not the executor. Delegate to subagents for actual file operations, code changes, and system commands.`;
  }

  /**
   * Create the spawn_subagent tool for the orchestrator
   */
  private createSpawnSubagentTool() {
    const self = this;

    return tool({
      description:
        'Spawn a specialized subagent to handle a specific task. The subagent will execute with appropriate tools and return a summarized result.',
      parameters: z.object({
        type: z
          .enum(['file-explorer', 'code-editor', 'shell-executor', 'researcher'])
          .describe('The type of subagent to spawn'),
        task: z.string().describe('Clear, specific task for the subagent to accomplish'),
        context: z
          .string()
          .optional()
          .describe('Additional context from previous subagent results (optional)'),
      }),
      execute: async ({ type, task, context }) => {
        try {
          console.log(`Spawning ${type} subagent for task: ${task.substring(0, 100)}...`);

          // Spawn and execute the subagent
          const result = await self.subagentManager.spawnSubagent(
            type as SubagentType,
            task,
            context
          );

          // Reduce the context (already done in SubagentManager, but we have the full result)
          const reducedContext = await import('../context/reducer.js').then((m) =>
            m.reduceContext({
              subagentId: result.id,
              task: result.task,
              conversation: result.fullConversation,
              toolCalls: result.toolCalls,
              result: result.result,
              success: result.success,
            })
          );

          // Store the reduced context
          self.subagentResults.push(reducedContext);

          // Return a concise summary for the orchestrator
          return {
            success: result.success,
            subagentId: result.id,
            type,
            task,
            summary: reducedContext.summary,
            keyFindings: reducedContext.keyFindings,
            fileChanges: reducedContext.fileChanges,
            errors: reducedContext.errorsEncountered,
            fullResult: result.result,
          };
        } catch (error) {
          console.error('Error spawning subagent:', error);
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            type,
            task,
          };
        }
      },
    });
  }

  /**
   * Execute a user request
   */
  async execute(userRequest: string): Promise<string> {
    try {
      // Add user message
      this.messages.push({
        role: 'user',
        content: userRequest,
      });

      streamingManager.emitAgentThinking(
        this.id,
        'Orchestrator analyzing request...',
        this.sessionId
      );

      let step = 0;
      let finalResponse = '';

      while (step < MAX_ORCHESTRATOR_STEPS) {
        step++;

        // Prepare context from previous subagent results
        const contextSummary = this.buildContextSummary();

        // Create the enhanced system prompt with context
        const systemPrompt =
          this.getSystemPrompt() +
          (contextSummary
            ? `\n\nPREVIOUS SUBAGENT RESULTS:\n${contextSummary}`
            : '');

        // Generate response with spawn_subagent tool
        const response = await generateText({
          model: anthropic(ORCHESTRATOR_MODEL),
          system: systemPrompt,
          messages: this.messages,
          tools: {
            spawn_subagent: this.createSpawnSubagentTool(),
          },
          maxSteps: 5, // Allow multiple tool calls per orchestrator step
        });

        // Stream text response
        if (response.text) {
          streamingManager.emitTextDelta(this.id, response.text, this.sessionId);
          finalResponse = response.text;
        }

        // Add assistant response to messages
        const assistantMessage = response.response.messages[response.response.messages.length - 1];
        if (assistantMessage.role === 'assistant') {
          this.messages.push({
            role: 'assistant',
            content: assistantMessage.content,
          });
        }

        // Check if there were tool calls
        if (response.toolCalls && response.toolCalls.length > 0) {
          // Add tool results to messages
          if (response.toolResults && response.toolResults.length > 0) {
            this.messages.push({
              role: 'tool',
              content: response.toolResults.map((result) => ({
                type: 'tool-result' as const,
                toolCallId: result.toolCallId,
                toolName: result.toolName,
                result: result.result,
              })),
            });
          }

          // Continue the loop to process tool results
          continue;
        } else {
          // No more tool calls, orchestrator is done
          break;
        }
      }

      if (step >= MAX_ORCHESTRATOR_STEPS) {
        finalResponse += '\n\n[Note: Reached maximum orchestration steps]';
      }

      streamingManager.emitTaskCompleted(this.id, finalResponse, true, this.sessionId);

      return finalResponse;
    } catch (error) {
      const errorMessage = `Orchestrator error: ${error instanceof Error ? error.message : String(error)}`;
      streamingManager.emitError(
        this.id,
        'Orchestration failed',
        error instanceof Error ? error.message : String(error),
        this.sessionId
      );

      streamingManager.emitTaskCompleted(this.id, errorMessage, false, this.sessionId);

      throw error;
    }
  }

  /**
   * Build a summary of previous subagent results for context
   */
  private buildContextSummary(): string {
    if (this.subagentResults.length === 0) {
      return '';
    }

    let summary = '';

    for (const result of this.subagentResults) {
      summary += `\n--- ${result.subagentId} (${result.task.substring(0, 80)}) ---\n`;
      summary += `Summary: ${result.summary}\n`;

      if (result.keyFindings.length > 0) {
        summary += `Key Findings:\n${result.keyFindings.map((f) => `  - ${f}`).join('\n')}\n`;
      }

      if (result.fileChanges.length > 0) {
        summary += `File Changes:\n${result.fileChanges.map((fc) => `  - ${fc.action}: ${fc.path}`).join('\n')}\n`;
      }

      if (result.errorsEncountered.length > 0) {
        summary += `Errors:\n${result.errorsEncountered.map((e) => `  - ${e}`).join('\n')}\n`;
      }
    }

    return summary;
  }

  /**
   * Get the session ID
   */
  getSessionId(): string {
    return this.sessionId;
  }

  /**
   * Get conversation history
   */
  getMessages(): CoreMessage[] {
    return this.messages;
  }

  /**
   * Get all subagent results
   */
  getSubagentResults(): ReducedContext[] {
    return this.subagentResults;
  }

  /**
   * Clean up resources
   */
  cleanup(): void {
    this.subagentManager.cleanup();
  }
}

/**
 * Factory function to create a new orchestrator instance
 */
export function createOrchestrator(config: OrchestratorConfig = {}): Orchestrator {
  return new Orchestrator(config);
}
