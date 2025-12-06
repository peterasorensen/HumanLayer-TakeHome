import { anthropic } from '@ai-sdk/anthropic';
import { generateText, CoreMessage } from 'ai';
import { ReducedContext, SubagentResult, FileChange, ToolCallRecord } from '../agents/types.js';

const CONTEXT_REDUCER_MODEL = process.env.CONTEXT_REDUCER_MODEL || 'claude-3-5-haiku-20241022';
const MAX_CONTEXT_TOKENS = parseInt(process.env.MAX_CONTEXT_TOKENS || '500', 10);

interface ContextReductionInput {
  subagentId: string;
  task: string;
  conversation: CoreMessage[];
  toolCalls: ToolCallRecord[];
  result: string;
  success: boolean;
}

/**
 * Ruthlessly reduce subagent context to essential information only
 */
export async function reduceContext(input: ContextReductionInput): Promise<ReducedContext> {
  const { subagentId, task, conversation, toolCalls, result, success } = input;

  // Estimate original token count (rough approximation: 1 token ≈ 4 characters)
  const originalContent = JSON.stringify({ conversation, toolCalls, result });
  const originalTokenCount = Math.ceil(originalContent.length / 4);

  try {
    // Extract file changes from tool calls
    const fileChanges = extractFileChanges(toolCalls);

    // Build a comprehensive context string
    const contextString = buildContextString(conversation, toolCalls, result);

    // Use LLM to summarize ruthlessly
    const summary = await summarizeWithLLM(task, contextString, fileChanges);

    // Extract key findings from the summary
    const keyFindings = extractKeyFindings(summary, toolCalls);

    // Extract errors encountered
    const errorsEncountered = extractErrors(conversation, toolCalls, result);

    // Build the reduced context
    const reducedContext: ReducedContext = {
      subagentId,
      task,
      keyFindings,
      fileChanges,
      errorsEncountered,
      summary,
      originalTokenCount,
      reducedTokenCount: Math.ceil(summary.length / 4),
    };

    console.log(
      `Context reduced for ${subagentId}: ${originalTokenCount} -> ${reducedContext.reducedTokenCount} tokens (${Math.round((1 - reducedContext.reducedTokenCount / originalTokenCount) * 100)}% reduction)`
    );

    return reducedContext;
  } catch (error) {
    console.error('Error reducing context:', error);

    // Fallback: create a basic reduced context without LLM
    return {
      subagentId,
      task,
      keyFindings: [`Task ${success ? 'completed' : 'failed'}: ${task}`],
      fileChanges: extractFileChanges(toolCalls),
      errorsEncountered: extractErrors(conversation, toolCalls, result),
      summary: result.substring(0, MAX_CONTEXT_TOKENS * 4),
      originalTokenCount,
      reducedTokenCount: MAX_CONTEXT_TOKENS,
    };
  }
}

/**
 * Extract file changes from tool calls
 */
function extractFileChanges(toolCalls: ToolCallRecord[]): FileChange[] {
  const changes: FileChange[] = [];
  const seenPaths = new Set<string>();

  for (const call of toolCalls) {
    let change: FileChange | null = null;

    switch (call.tool) {
      case 'readFile':
        if (call.args.path && typeof call.args.path === 'string') {
          change = {
            path: call.args.path,
            action: 'read',
          };
        }
        break;

      case 'writeFile':
        if (call.args.path && typeof call.args.path === 'string') {
          change = {
            path: call.args.path,
            action: seenPaths.has(call.args.path) ? 'modified' : 'created',
            summary: `Wrote ${typeof call.args.content === 'string' ? call.args.content.length : '?'} characters`,
          };
        }
        break;

      case 'editFile':
        if (call.args.path && typeof call.args.path === 'string') {
          change = {
            path: call.args.path,
            action: 'modified',
            summary: `Replaced text`,
          };
        }
        break;

      case 'deleteFile':
        if (call.args.path && typeof call.args.path === 'string') {
          change = {
            path: call.args.path,
            action: 'deleted',
          };
        }
        break;
    }

    if (change) {
      changes.push(change);
      seenPaths.add(change.path);
    }
  }

  return changes;
}

/**
 * Build a context string from conversation and tool calls
 */
function buildContextString(
  conversation: CoreMessage[],
  toolCalls: ToolCallRecord[],
  result: string
): string {
  let context = `FINAL RESULT:\n${result}\n\n`;

  context += `CONVERSATION SUMMARY:\n`;
  for (const message of conversation) {
    if (message.role === 'assistant' && typeof message.content === 'string') {
      context += `Assistant: ${message.content.substring(0, 200)}\n`;
    }
  }

  context += `\nTOOL CALLS (${toolCalls.length} total):\n`;
  for (const call of toolCalls.slice(-10)) {
    // Only last 10 tool calls
    context += `- ${call.tool}(${JSON.stringify(call.args).substring(0, 100)})\n`;
  }

  return context;
}

/**
 * Use LLM to create a ruthless summary
 */
async function summarizeWithLLM(
  task: string,
  contextString: string,
  fileChanges: FileChange[]
): Promise<string> {
  const systemPrompt = `You are a context reduction specialist. Your job is to ruthlessly summarize subagent execution results into the most concise, essential information only.

Focus on:
1. What was accomplished or discovered
2. Critical findings or insights
3. Any errors or issues
4. Essential file changes

Be extremely concise. Maximum ${MAX_CONTEXT_TOKENS} tokens. No fluff, no pleasantries.`;

  const userPrompt = `Original Task: ${task}

Context to reduce:
${contextString}

File Changes:
${fileChanges.map((fc) => `- ${fc.action}: ${fc.path}`).join('\n')}

Provide a ruthlessly concise summary of what happened and what was accomplished.`;

  const response = await generateText({
    model: anthropic(CONTEXT_REDUCER_MODEL),
    system: systemPrompt,
    prompt: userPrompt,
    maxTokens: MAX_CONTEXT_TOKENS,
    temperature: 0.3,
  });

  return response.text;
}

/**
 * Extract key findings from summary and tool calls
 */
function extractKeyFindings(summary: string, toolCalls: ToolCallRecord[]): string[] {
  const findings: string[] = [];

  // Extract findings from summary (split by newlines and bullet points)
  const summaryLines = summary
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  for (const line of summaryLines) {
    if (line.match(/^[-•*\d.]/)) {
      findings.push(line.replace(/^[-•*\d.]+\s*/, ''));
    } else if (line.length > 10 && line.length < 200) {
      findings.push(line);
    }
  }

  // Add significant tool results
  for (const call of toolCalls) {
    if (call.tool === 'searchFiles' && call.result) {
      const result = call.result as any;
      if (result.count > 0) {
        findings.push(`Found ${result.count} files matching pattern`);
      }
    }
  }

  return findings.slice(0, 10); // Max 10 findings
}

/**
 * Extract errors from conversation, tool calls, and result
 */
function extractErrors(
  _conversation: CoreMessage[],
  toolCalls: ToolCallRecord[],
  result: string
): string[] {
  const errors: string[] = [];

  // Check tool call results for errors
  for (const call of toolCalls) {
    if (call.result && typeof call.result === 'object') {
      const resultObj = call.result as any;
      if (resultObj.success === false && resultObj.error) {
        errors.push(`${call.tool}: ${resultObj.error}`);
      }
    }
  }

  // Check result for error keywords
  const errorKeywords = ['error', 'failed', 'exception', 'unable to', 'could not', 'cannot'];
  const resultLower = result.toLowerCase();

  for (const keyword of errorKeywords) {
    if (resultLower.includes(keyword)) {
      const match = result.match(new RegExp(`.{0,50}${keyword}.{0,50}`, 'i'));
      if (match) {
        errors.push(match[0].trim());
        break; // Only add one error from result
      }
    }
  }

  return errors.slice(0, 5); // Max 5 errors
}

/**
 * Simple context reduction without LLM (fallback or for testing)
 */
export function simpleReduceContext(subagentResult: SubagentResult): ReducedContext {
  const fileChanges = extractFileChanges(subagentResult.toolCalls);
  const errors = extractErrors(subagentResult.fullConversation, subagentResult.toolCalls, subagentResult.result);

  const originalTokenCount = Math.ceil(JSON.stringify(subagentResult).length / 4);

  return {
    subagentId: subagentResult.id,
    task: subagentResult.task,
    keyFindings: [subagentResult.result.substring(0, 200)],
    fileChanges,
    errorsEncountered: errors,
    summary: subagentResult.result.substring(0, MAX_CONTEXT_TOKENS * 4),
    originalTokenCount,
    reducedTokenCount: MAX_CONTEXT_TOKENS,
  };
}
