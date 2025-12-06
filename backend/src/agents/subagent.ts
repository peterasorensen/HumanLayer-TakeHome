import { anthropic } from '@ai-sdk/anthropic';
import { generateText, CoreMessage } from 'ai';
import { v4 as uuidv4 } from 'uuid';
import {
  SubagentType,
  SubagentResult,
  ToolCallRecord,
  AgentConfig,
} from './types.js';
import { getToolsForSubagent, subagentDescriptions } from '../tools/index.js';
import { streamingManager } from '../streaming/manager.js';
import { reduceContext } from '../context/reducer.js';

const SUBAGENT_MODEL = process.env.SUBAGENT_MODEL || 'claude-sonnet-4-5-20250929';
const MAX_STEPS = 15;

/**
 * Base Subagent class that handles task execution with specific tools
 */
export class Subagent {
  private config: AgentConfig;
  private sessionId?: string;

  constructor(type: SubagentType, _task: string, sessionId?: string) {
    const tools = getToolsForSubagent(type);

    this.config = {
      id: uuidv4(),
      type,
      model: SUBAGENT_MODEL,
      systemPrompt: this.getSystemPrompt(type),
      tools,
      maxSteps: MAX_STEPS,
    };

    this.sessionId = sessionId;
  }

  /**
   * Get the system prompt for a specific subagent type
   */
  private getSystemPrompt(type: SubagentType): string {
    const basePrompt = `You are a specialized AI subagent in the Agentic Codex system.

Your specialization: ${subagentDescriptions[type]}

Important guidelines:
1. Focus only on the specific task assigned to you
2. Use your available tools efficiently
3. Be thorough but concise in your analysis
4. Report findings clearly and completely
5. If you encounter errors, explain them clearly
6. Stop when the task is complete or you've reached your limits

Your response will be summarized by a context reducer, so make your final answer clear and actionable.`;

    const specificPrompts: Record<SubagentType, string> = {
      'file-explorer': `
You can:
- Read file contents
- List directory contents
- Search for files by pattern
- Explore project structure

Always provide clear paths and organize your findings logically.`,

      'code-editor': `
You can:
- Read existing files
- Create new files
- Edit file contents (string replacement)
- Delete files
- Create directories

When editing:
- Always read the file first
- Make precise, targeted changes
- Verify your changes make sense
- Report what you changed`,

      'shell-executor': `
You can:
- Execute shell commands
- Run build tools, tests, git commands
- Install dependencies
- Perform system operations

When executing commands:
- Explain what each command does
- Check for errors in output
- Provide clear status of success/failure
- Be careful with destructive operations`,

      'researcher': `
You can:
- Read multiple files
- Search across the codebase
- Analyze code patterns
- List directory structures

When researching:
- Be systematic in your analysis
- Connect related information
- Identify patterns and relationships
- Summarize your findings clearly`,
    };

    return basePrompt + '\n' + specificPrompts[type];
  }

  /**
   * Execute the subagent task
   */
  async execute(task: string): Promise<SubagentResult> {
    const messages: CoreMessage[] = [
      {
        role: 'user',
        content: task,
      },
    ];

    const toolCalls: ToolCallRecord[] = [];
    let currentStep = 0;
    let finalResult = '';
    let success = true;

    try {
      streamingManager.emitAgentThinking(
        this.config.id,
        `Starting ${this.config.type} task...`,
        this.sessionId
      );

      while (currentStep < (this.config.maxSteps || MAX_STEPS)) {
        currentStep++;

        // Generate response with tools
        const response = await generateText({
          model: anthropic(this.config.model),
          system: this.config.systemPrompt,
          messages,
          tools: this.config.tools,
          maxSteps: 1, // Process one step at a time for better control
        });

        // Process text response
        if (response.text) {
          streamingManager.emitTextDelta(this.config.id, response.text, this.sessionId);
          finalResult += response.text + '\n';
        }

        // Add assistant response to messages
        const assistantMessage = response.response.messages[response.response.messages.length - 1];
        if (assistantMessage.role === 'assistant') {
          messages.push({
            role: 'assistant',
            content: assistantMessage.content,
          });
        }

        // Process tool calls
        if (response.toolCalls && response.toolCalls.length > 0) {
          // Get tool results with proper type casting
          const toolResults = response.toolResults as Array<{
            toolCallId: string;
            toolName: string;
            result: unknown;
          }> | undefined;

          // Create a map of tool results by toolCallId for easy lookup
          const toolResultsMap = new Map<string, unknown>();
          if (toolResults) {
            for (const result of toolResults) {
              toolResultsMap.set(result.toolCallId, result.result);
            }
          }

          for (const toolCall of response.toolCalls) {
            const toolCallId = toolCall.toolCallId;
            const toolResult = toolResultsMap.get(toolCallId);

            streamingManager.emitToolCall(
              this.config.id,
              toolCall.toolName,
              toolCall.args as Record<string, unknown>,
              toolCallId,
              'started',
              this.sessionId
            );

            // Record the tool call
            const record: ToolCallRecord = {
              tool: toolCall.toolName,
              args: toolCall.args as Record<string, unknown>,
              result: toolResult,
              timestamp: Date.now(),
              agentId: this.config.id,
            };

            toolCalls.push(record);

            streamingManager.emitToolResult(
              this.config.id,
              toolCall.toolName,
              toolResult,
              toolCallId,
              true,
              this.sessionId
            );
          }

          // Add tool results to messages if they exist
          if (toolResults && toolResults.length > 0) {
            messages.push({
              role: 'tool',
              content: toolResults.map((result) => ({
                type: 'tool-result' as const,
                toolCallId: result.toolCallId,
                toolName: result.toolName,
                result: result.result,
              })),
            });
          }
        } else {
          // No more tool calls, task is complete
          break;
        }
      }

      if (currentStep >= (this.config.maxSteps || MAX_STEPS)) {
        finalResult += `\n[Warning: Reached maximum steps limit of ${this.config.maxSteps}]`;
        streamingManager.emitAgentThinking(
          this.config.id,
          'Reached maximum steps limit',
          this.sessionId
        );
      }
    } catch (error) {
      success = false;
      finalResult = `Error executing task: ${error instanceof Error ? error.message : String(error)}`;
      streamingManager.emitError(
        this.config.id,
        'Task execution failed',
        error instanceof Error ? error.message : String(error),
        this.sessionId
      );
    }

    return {
      id: this.config.id,
      task,
      success,
      result: finalResult.trim(),
      toolCalls,
      fullConversation: messages,
    };
  }

  getId(): string {
    return this.config.id;
  }

  getType(): SubagentType {
    return this.config.type as SubagentType;
  }
}

/**
 * Subagent Manager - handles spawning and managing subagents
 */
export class SubagentManager {
  private activeSubagents: Map<string, Subagent> = new Map();
  private sessionId?: string;

  constructor(sessionId?: string) {
    this.sessionId = sessionId;
  }

  /**
   * Spawn a new subagent to handle a specific task
   */
  async spawnSubagent(type: SubagentType, task: string, context?: string): Promise<SubagentResult> {
    const subagent = new Subagent(type, task, this.sessionId);
    const subagentId = subagent.getId();

    this.activeSubagents.set(subagentId, subagent);

    // Emit spawned event
    streamingManager.emitSubagentSpawned(
      'orchestrator',
      subagentId,
      type,
      task,
      this.sessionId
    );

    // Build full task with context
    const fullTask = context ? `Context:\n${context}\n\nTask:\n${task}` : task;

    try {
      // Execute the subagent
      const result = await subagent.execute(fullTask);

      // Reduce the context
      const reducedContext = await reduceContext({
        subagentId: result.id,
        task: result.task,
        conversation: result.fullConversation,
        toolCalls: result.toolCalls,
        result: result.result,
        success: result.success,
      });

      // Emit completion event
      streamingManager.emitSubagentCompleted(
        'orchestrator',
        subagentId,
        task,
        reducedContext,
        result.success,
        this.sessionId
      );

      // Clean up
      this.activeSubagents.delete(subagentId);

      return result;
    } catch (error) {
      streamingManager.emitError(
        subagentId,
        'Subagent execution failed',
        error instanceof Error ? error.message : String(error),
        this.sessionId
      );

      this.activeSubagents.delete(subagentId);

      throw error;
    }
  }

  /**
   * Get active subagent count
   */
  getActiveCount(): number {
    return this.activeSubagents.size;
  }

  /**
   * Clean up all subagents
   */
  cleanup(): void {
    this.activeSubagents.clear();
  }
}
