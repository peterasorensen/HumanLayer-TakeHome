# Agentic Codex Backend

A production-ready backend for an AI coding agent system with orchestrator pattern, subagent management, context reduction, and WebSocket streaming.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Client (Frontend)                        │
└────────────────────┬────────────────────────────────────────┘
                     │ WebSocket + REST
┌────────────────────▼────────────────────────────────────────┐
│                  Express Server                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │           Streaming Manager                          │   │
│  │  (Broadcasts events to all connected clients)        │   │
│  └──────────────────────────────────────────────────────┘   │
└────────────────────┬────────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────────┐
│                  Orchestrator Agent                         │
│  - Main coordinator using Claude Opus 4.5                   │
│  - Breaks down tasks and delegates to subagents             │
│  - Maintains context and synthesizes results                │
│                                                              │
│  Tool: spawn_subagent                                        │
└──────┬─────────┬─────────┬─────────┬─────────────────────────┘
       │         │         │         │
   ┌───▼──┐  ┌──▼───┐  ┌──▼───┐  ┌──▼────┐
   │File  │  │Code  │  │Shell │  │Research│
   │Explor│  │Editor│  │Exec  │  │  er   │
   └──┬───┘  └──┬───┘  └──┬───┘  └──┬────┘
      │         │         │         │
      └─────────┴─────────┴─────────┘
                  │
        ┌─────────▼─────────┐
        │ Context Reducer   │
        │ (Claude Haiku)    │
        │ Summarizes to     │
        │ max 500 tokens    │
        └───────────────────┘
```

## Features

- **Orchestrator Pattern**: Main agent delegates to specialized subagents
- **4 Specialized Subagents**:
  - `file-explorer`: Read files, list directories, search files
  - `code-editor`: Create, edit, modify, delete files
  - `shell-executor`: Execute shell commands
  - `researcher`: Analyze codebases, research patterns
- **Context Reduction**: Ruthlessly summarizes subagent output to prevent context bloat
- **WebSocket Streaming**: Real-time streaming of all tool calls and responses
- **Session Management**: Multiple concurrent sessions with isolation
- **Production-Ready**: TypeScript, error handling, graceful shutdown

## Project Structure

```
backend/
├── src/
│   ├── index.ts                 # Main server (Express + WebSocket)
│   ├── agents/
│   │   ├── types.ts            # Type definitions
│   │   ├── orchestrator.ts     # Orchestrator agent
│   │   └── subagent.ts         # Subagent base class + manager
│   ├── tools/
│   │   ├── index.ts            # Tool registry
│   │   ├── file-tools.ts       # File operations
│   │   ├── shell-tools.ts      # Shell execution
│   │   └── edit-tools.ts       # File editing
│   ├── context/
│   │   └── reducer.ts          # Context reduction engine
│   └── streaming/
│       └── manager.ts          # WebSocket streaming manager
├── package.json
├── tsconfig.json
└── .env.example
```

## Installation

1. Install dependencies:

```bash
cd backend
npm install
```

2. Create `.env` file:

```bash
cp .env.example .env
```

3. Add your Anthropic API key to `.env`:

```env
ANTHROPIC_API_KEY=your-anthropic-api-key-here
```

## Running the Server

### Development Mode

```bash
npm run dev
```

### Production Mode

```bash
npm run build
npm start
```

## API Endpoints

### Health Check

```http
GET /health
```

Returns server health status and metrics.

### Create Session

```http
POST /api/sessions
Content-Type: application/json

{
  "workingDirectory": "/path/to/project"
}
```

Returns:

```json
{
  "sessionId": "uuid",
  "createdAt": "2025-12-06T...",
  "workingDirectory": "/path/to/project"
}
```

### Execute Task

```http
POST /api/sessions/:sessionId/execute
Content-Type: application/json

{
  "task": "Create a new React component called Button"
}
```

Returns:

```json
{
  "success": true,
  "result": "I've created the Button component...",
  "sessionId": "uuid",
  "timestamp": "2025-12-06T..."
}
```

### Get Session Info

```http
GET /api/sessions/:sessionId
```

### Delete Session

```http
DELETE /api/sessions/:sessionId
```

### List All Sessions

```http
GET /api/sessions
```

## WebSocket Connection

Connect to WebSocket for real-time event streaming:

```javascript
const ws = new WebSocket('ws://localhost:3001?sessionId=your-session-id');

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log('Event:', data);
};
```

### WebSocket Event Types

All events follow this structure:

```typescript
{
  type: 'tool_call' | 'tool_result' | 'text_delta' | 'subagent_spawned' | 'subagent_completed' | 'agent_thinking' | 'error' | 'task_completed',
  timestamp: number,
  agentId: string,
  // ... additional fields based on type
}
```

#### Tool Call Event

```json
{
  "type": "tool_call",
  "timestamp": 1234567890,
  "agentId": "subagent-uuid",
  "tool": "readFile",
  "args": { "path": "/path/to/file.ts" },
  "status": "started",
  "toolCallId": "uuid"
}
```

#### Tool Result Event

```json
{
  "type": "tool_result",
  "timestamp": 1234567890,
  "agentId": "subagent-uuid",
  "tool": "readFile",
  "result": { "success": true, "content": "..." },
  "toolCallId": "uuid",
  "success": true
}
```

#### Text Delta Event

```json
{
  "type": "text_delta",
  "timestamp": 1234567890,
  "agentId": "orchestrator",
  "delta": "I'm analyzing your request..."
}
```

#### Subagent Spawned Event

```json
{
  "type": "subagent_spawned",
  "timestamp": 1234567890,
  "agentId": "orchestrator",
  "subagentId": "uuid",
  "subagentType": "code-editor",
  "task": "Create a new component"
}
```

#### Subagent Completed Event

```json
{
  "type": "subagent_completed",
  "timestamp": 1234567890,
  "agentId": "orchestrator",
  "subagentId": "uuid",
  "task": "Create a new component",
  "result": {
    "summary": "Created Button.tsx with...",
    "keyFindings": ["..."],
    "fileChanges": [{ "path": "...", "action": "created" }],
    "errorsEncountered": []
  },
  "success": true
}
```

## Configuration

Environment variables (`.env`):

| Variable                  | Default                       | Description                    |
| ------------------------- | ----------------------------- | ------------------------------ |
| `ANTHROPIC_API_KEY`       | (required)                    | Your Anthropic API key         |
| `PORT`                    | `3001`                        | Server port                    |
| `NODE_ENV`                | `development`                 | Environment                    |
| `ORCHESTRATOR_MODEL`      | `claude-opus-4-5-20251101`    | Model for orchestrator         |
| `SUBAGENT_MODEL`          | `claude-sonnet-4-5-20250929`  | Model for subagents            |
| `CONTEXT_REDUCER_MODEL`   | `claude-3-5-haiku-20241022`   | Model for context reduction    |
| `MAX_CONTEXT_TOKENS`      | `500`                         | Max tokens for reduced context |
| `ENABLE_CONTEXT_REDUCTION`| `true`                        | Enable context reduction       |

## How It Works

### 1. User Request

User sends a task via REST API:

```
POST /api/sessions/:sessionId/execute
{ "task": "Refactor the authentication module" }
```

### 2. Orchestrator Analysis

Orchestrator (Claude Opus 4.5) analyzes the request and decides which subagents to spawn:

```
Orchestrator: "I need to understand the current auth module first"
→ Spawns file-explorer subagent
```

### 3. Subagent Execution

File-explorer subagent executes with its tools:

```
file-explorer:
  → readFile("src/auth/index.ts")
  → listDirectory("src/auth")
  → searchFiles(pattern="auth*.ts")
```

### 4. Context Reduction

Subagent's full conversation (potentially 10,000+ tokens) is reduced to essentials:

```
Original: 10,000 tokens (full conversation, all tool calls, outputs)
↓
Reduced: 500 tokens (key findings, file changes, errors only)
```

### 5. Orchestrator Decision

Orchestrator receives reduced context and decides next steps:

```
Orchestrator: "Now I understand the structure. Let me refactor it."
→ Spawns code-editor subagent
```

### 6. Response

Final synthesized response is returned to user with all streaming events captured in real-time via WebSocket.

## Error Handling

- **Invalid API Key**: Server exits with error message
- **Session Not Found**: Returns 404 with session ID
- **Tool Execution Failure**: Captured in tool result events
- **Subagent Failure**: Reported in subagent_completed event with success=false
- **Orchestrator Failure**: Returns 500 with error details
- **WebSocket Errors**: Automatically reconnect on client side

## Performance Considerations

- **Context Reduction**: Prevents context window overflow by summarizing subagent results
- **Streaming**: Real-time updates without polling
- **Session Isolation**: Each session has independent orchestrator and subagents
- **Graceful Shutdown**: Cleans up all sessions and connections
- **Error Recovery**: Subagent failures don't crash the orchestrator

## Development

### Type Checking

```bash
npm run typecheck
```

### Building

```bash
npm run build
```

### Code Structure Best Practices

- All file paths use absolute paths (resolved via `path.resolve()`)
- All async operations have proper error handling
- TypeScript strict mode enabled
- Modular, testable architecture

## Example Usage

```typescript
// Create a session
const session = await fetch('http://localhost:3001/api/sessions', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ workingDirectory: '/my/project' })
}).then(r => r.json());

// Connect WebSocket
const ws = new WebSocket(`ws://localhost:3001?sessionId=${session.sessionId}`);

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);

  switch (data.type) {
    case 'tool_call':
      console.log(`Tool called: ${data.tool}`);
      break;
    case 'text_delta':
      console.log(`Agent says: ${data.delta}`);
      break;
    case 'subagent_spawned':
      console.log(`Spawned ${data.subagentType} for: ${data.task}`);
      break;
  }
};

// Execute a task
const result = await fetch(`http://localhost:3001/api/sessions/${session.sessionId}/execute`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    task: 'Add error handling to all API routes'
  })
}).then(r => r.json());

console.log('Result:', result);
```

## License

MIT

---

Built with Claude AI SDK, Express, WebSocket, and TypeScript.
