# Agentic Codex Backend Architecture

Detailed technical documentation of the system architecture, design decisions, and implementation.

## Table of Contents

1. [System Overview](#system-overview)
2. [Component Architecture](#component-architecture)
3. [Data Flow](#data-flow)
4. [Context Reduction Strategy](#context-reduction-strategy)
5. [Streaming Architecture](#streaming-architecture)
6. [Tool System](#tool-system)
7. [Error Handling](#error-handling)
8. [Performance Considerations](#performance-considerations)
9. [Design Decisions](#design-decisions)

## System Overview

The Agentic Codex backend implements a hierarchical agent system with the following characteristics:

- **Orchestrator Pattern**: Single coordinator delegates to specialized workers
- **Context-Aware**: Maintains conversation context while preventing bloat
- **Real-Time Streaming**: All operations broadcast via WebSocket
- **Tool-Based Execution**: Agents use tools (not direct code execution)
- **Production-Ready**: TypeScript, error handling, session management

### Key Technologies

- **Vercel AI SDK**: LLM interaction and tool calling
- **Anthropic Claude**: Multiple models for different roles
- **Express**: REST API server
- **WebSocket (ws)**: Real-time bidirectional communication
- **TypeScript**: Type safety and developer experience
- **Zod**: Runtime type validation

## Component Architecture

### 1. Express Server (`src/index.ts`)

The main server manages:

- **HTTP Endpoints**: REST API for session and task management
- **WebSocket Server**: Real-time event streaming
- **Session Registry**: Map of active orchestrator instances
- **Graceful Shutdown**: Cleanup on SIGTERM/SIGINT

**Responsibilities:**
- Accept incoming HTTP requests
- Manage WebSocket connections
- Route requests to appropriate orchestrator sessions
- Handle server lifecycle

### 2. Orchestrator Agent (`src/agents/orchestrator.ts`)

The main coordinator using Claude Opus 4.5.

**Key Features:**
- Single tool: `spawn_subagent`
- Maintains conversation history
- Stores reduced subagent results
- Synthesizes final responses

**System Prompt Strategy:**
```
1. Understand the request
2. Break into subtasks
3. Delegate to appropriate subagents
4. Review results
5. Synthesize response
```

**Decision Making:**
- Analyzes user request
- Determines which subagent type is needed
- Provides clear task instructions
- Evaluates subagent results
- Decides whether to spawn additional subagents

### 3. Subagent System (`src/agents/subagent.ts`)

Specialized workers using Claude Sonnet 4.5.

**Subagent Types:**

| Type             | Purpose                  | Tools                                    |
| ---------------- | ------------------------ | ---------------------------------------- |
| `file-explorer`  | File system exploration  | readFile, listDirectory, searchFiles     |
| `code-editor`    | File manipulation        | readFile, writeFile, editFile, deleteFile|
| `shell-executor` | Command execution        | executeCommand, readFile, listDirectory  |
| `researcher`     | Code analysis            | readFile, searchFiles, listDirectory     |

**Execution Flow:**
1. Receive task from orchestrator
2. Generate response with tools
3. Execute tool calls
4. Add results to conversation
5. Continue until task complete or max steps
6. Return full conversation and results

**Step Limiting:**
- Default: 15 steps per subagent
- Prevents infinite loops
- Ensures timely completion

### 4. Context Reducer (`src/context/reducer.ts`)

Uses Claude Haiku to ruthlessly summarize subagent output.

**Input:**
- Full conversation (potentially 10,000+ tokens)
- All tool calls and results
- Final result text

**Output (max 500 tokens):**
- Summary
- Key findings (max 10)
- File changes
- Errors encountered
- Token count metrics

**Reduction Process:**
1. Extract file changes from tool calls
2. Build context string from conversation
3. Use LLM to summarize ruthlessly
4. Extract structured data (findings, errors)
5. Return compact representation

**Fallback Strategy:**
If LLM call fails, use simple reduction:
- Truncate result to 500 tokens
- Extract file changes from tool calls
- Parse errors from result text

### 5. Streaming Manager (`src/streaming/manager.ts`)

Manages WebSocket connections and event broadcasting.

**Client Registry:**
- Map of client ID → WebSocket + session ID
- Automatic cleanup on disconnect
- Session-based filtering

**Event Types:**
- `tool_call`: Tool invocation started
- `tool_result`: Tool execution completed
- `text_delta`: Text chunk from agent
- `subagent_spawned`: New subagent created
- `subagent_completed`: Subagent finished with reduced context
- `agent_thinking`: Status update
- `error`: Error occurred
- `task_completed`: Final result

**Broadcasting Strategy:**
- If sessionId provided, only send to that session's clients
- If no sessionId, broadcast to all clients
- Automatic JSON serialization
- Error handling for failed sends

### 6. Tool System (`src/tools/`)

Collection of tools organized by category.

**Design Principles:**
- Each tool returns structured result with `success` flag
- Tools use Zod for parameter validation
- Tools handle their own errors
- Tools return informative error messages

**File Tools:**
- `readFile`: Read file contents
- `writeFile`: Create/overwrite files
- `listDirectory`: List directory contents (with recursive option)
- `searchFiles`: Search by pattern (glob-like)

**Shell Tools:**
- `executeCommand`: Run shell commands with timeout and error handling

**Edit Tools:**
- `editFile`: String replacement editing
- `deleteFile`: Remove files
- `createDirectory`: Create directories recursively

**Tool Registry:**
- `getToolsForSubagent(type)`: Returns appropriate tool subset
- Prevents tool misuse (e.g., file-explorer can't execute commands)

## Data Flow

### Complete Request Flow

```
1. Client → POST /api/sessions/:sessionId/execute
   Body: { task: "Create a component" }

2. Express → Orchestrator.execute(task)

3. Orchestrator → Analyzes with Claude Opus
   Decides: "I need to create files, spawn code-editor"

4. Orchestrator → spawn_subagent tool
   {
     type: "code-editor",
     task: "Create Button.tsx component",
     context: "User wants a React component"
   }

5. SubagentManager → new Subagent("code-editor", task)
   Emits: subagent_spawned event via WebSocket

6. Subagent → Executes with Claude Sonnet
   - Calls writeFile tool
   - Emits: tool_call, tool_result events
   - Generates text responses
   - Emits: text_delta events

7. Subagent → Returns full result
   {
     id, task, success, result,
     toolCalls: [...],
     fullConversation: [...]
   }

8. ContextReducer → Reduce to 500 tokens
   Input: 8000 tokens (conversation + tools)
   Output: ReducedContext (500 tokens)

9. SubagentManager → Emits subagent_completed
   Includes reduced context

10. Orchestrator → Receives reduced context
    Adds to subagentResults array
    spawn_subagent tool returns summary

11. Orchestrator → Synthesizes final response
    "I've created the Button component..."

12. Express → Returns response
    { success: true, result: "..." }

13. Client → Receives final result
```

## Context Reduction Strategy

### Problem

Subagents can generate large amounts of data:
- Full conversation: 100+ messages
- Tool calls: Detailed arguments and results
- Output: Complete file contents

Without reduction, context window fills quickly.

### Solution

**Ruthless Summarization:**

1. **Extract Essential Data:**
   - Key findings (what was discovered)
   - File changes (what was modified)
   - Errors (what went wrong)

2. **LLM Summarization:**
   - Use fast, cheap model (Haiku)
   - Max 500 tokens output
   - Focus on actionable information

3. **Structured Output:**
   ```typescript
   {
     summary: "Created 3 files, found 2 errors",
     keyFindings: ["Component created", "Tests passing"],
     fileChanges: [{ path: "...", action: "created" }],
     errorsEncountered: ["Missing dependency"],
     originalTokenCount: 8543,
     reducedTokenCount: 487
   }
   ```

### Benefits

- **Prevents Context Overflow**: Can run many subagents
- **Focuses on Results**: Not implementation details
- **Enables Synthesis**: Orchestrator sees the big picture
- **Cost Efficient**: Less tokens = lower cost

### Trade-offs

- **Loss of Detail**: Can't see exact tool call sequences
- **Summary Quality**: Depends on Haiku's understanding
- **Recovery Difficulty**: Can't easily debug from reduced context

## Streaming Architecture

### Why WebSocket?

- **Real-Time Updates**: See progress as it happens
- **Bidirectional**: Could add user interruption later
- **Efficient**: No polling overhead
- **Persistent**: Single connection for entire session

### Event Design

All events share common structure:
```typescript
{
  type: string,
  timestamp: number,
  agentId: string,
  // ... type-specific fields
}
```

### Event Flow Timing

```
T+0ms    connection_established
T+10ms   agent_thinking "Analyzing request..."
T+100ms  subagent_spawned
T+150ms  tool_call "readFile"
T+200ms  tool_result (success)
T+250ms  text_delta "I found the file..."
T+300ms  subagent_completed (reduced context)
T+350ms  text_delta "Based on the findings..."
T+400ms  task_completed
```

### Session Filtering

Clients can connect with or without sessionId:
- With sessionId: Only receive events for that session
- Without: Receive all events (useful for monitoring)

## Tool System

### Tool Execution Model

Tools are **synchronous from the agent's perspective** but **async in implementation**:

```typescript
// Agent's view (via AI SDK)
const result = await tool.execute({ path: "/file.ts" });

// Implementation
execute: async ({ path }) => {
  try {
    const content = await fs.readFile(path, 'utf-8');
    return { success: true, content };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
```

### Tool Result Pattern

**Always return structured results:**
```typescript
// Success
{ success: true, ...data }

// Failure
{ success: false, error: "message", ...context }
```

### Tool Composition

Subagents receive only necessary tools:
- Prevents mistakes (file-explorer can't delete files)
- Reduces confusion (fewer tools = clearer purpose)
- Enforces separation of concerns

## Error Handling

### Levels of Error Handling

1. **Tool Level:**
   ```typescript
   try {
     // Tool operation
   } catch (error) {
     return { success: false, error: error.message };
   }
   ```

2. **Subagent Level:**
   ```typescript
   try {
     // Execute subagent
   } catch (error) {
     streamingManager.emitError(...);
     return { success: false, result: error.message };
   }
   ```

3. **Orchestrator Level:**
   ```typescript
   try {
     // Execute orchestrator
   } catch (error) {
     streamingManager.emitError(...);
     throw error; // Propagate to Express
   }
   ```

4. **Server Level:**
   ```typescript
   app.use((err, req, res, next) => {
     res.status(500).json({ error: err.message });
   });
   ```

### Error Recovery

- **Tool Failure**: Reported to subagent, can retry
- **Subagent Failure**: Reported to orchestrator, can spawn different subagent
- **Orchestrator Failure**: Returned to client as 500
- **Server Crash**: Process exits, requires restart

## Performance Considerations

### Token Usage Optimization

1. **Context Reduction**: 80-90% token reduction per subagent
2. **Model Selection**:
   - Orchestrator: Opus (best reasoning)
   - Subagents: Sonnet (good balance)
   - Reducer: Haiku (fast and cheap)

3. **Step Limiting**: Prevents runaway costs

### Memory Management

- Sessions stored in Map (O(1) lookup)
- Old sessions should be cleaned up (currently manual)
- WebSocket connections auto-cleanup on close

### Concurrency

- Each session runs independently
- No shared state between sessions
- Express handles multiple concurrent requests
- WebSocket broadcasts are non-blocking

### Scalability Considerations

**Current Limitations:**
- In-memory session storage (doesn't scale horizontally)
- No session persistence (lost on restart)
- Single process (no clustering)

**Future Improvements:**
- Redis for session storage
- Message queue for task distribution
- Horizontal scaling with load balancer
- Database for conversation history

## Design Decisions

### Why Orchestrator Pattern?

**Alternatives Considered:**
1. Single agent with all tools (too complex, confused)
2. Flat multi-agent (no coordination, chaos)
3. Peer-to-peer agents (complex communication)

**Why Orchestrator Wins:**
- Clear hierarchy and responsibility
- Specialized agents are focused
- Central coordination point
- Easy to reason about

### Why Context Reduction?

**Without reduction:**
- Context window fills after 3-4 subagents
- Orchestrator overwhelmed with details
- High costs

**With reduction:**
- Can run 20+ subagents
- Orchestrator sees big picture
- Lower costs
- Faster responses

### Why TypeScript?

- Type safety prevents runtime errors
- Better IDE support
- Self-documenting code
- Easier refactoring

### Why Vercel AI SDK?

**Alternatives:**
- Direct Anthropic SDK (more control, more boilerplate)
- LangChain (too heavy, too much abstraction)
- Custom implementation (reinventing the wheel)

**AI SDK Benefits:**
- Clean tool API
- Streaming support
- Multi-provider (could switch to OpenAI)
- Active development

### Why WebSocket over SSE?

**Server-Sent Events (SSE):**
- ✅ Simple, HTTP-based
- ❌ One-way only
- ❌ No binary data
- ❌ Limited browser support

**WebSocket:**
- ✅ Bidirectional (future interactivity)
- ✅ Binary support
- ✅ Lower overhead
- ✅ Wide support

## Future Enhancements

1. **Streaming Text Generation**: Currently batched, could be token-by-token
2. **User Interruption**: Cancel running tasks via WebSocket
3. **Multi-Agent Collaboration**: Subagents communicate directly
4. **Learning from Past**: Store successful strategies
5. **Cost Tracking**: Per-session token and cost metrics
6. **Testing Tools**: Add test execution subagent
7. **Git Operations**: Dedicated git subagent
8. **Code Analysis**: Static analysis tool integration
9. **Database Operations**: Database query subagent
10. **Deployment**: Deploy subagent for cloud operations

---

This architecture provides a solid foundation for building complex AI coding agent systems with clear separation of concerns, robust error handling, and real-time user feedback.
