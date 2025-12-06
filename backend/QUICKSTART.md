# Quick Start Guide

Get the Agentic Codex backend running in 5 minutes.

## Prerequisites

- Node.js 18+ installed
- Anthropic API key ([get one here](https://console.anthropic.com/))

## Steps

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` and add your API key:

```env
ANTHROPIC_API_KEY=sk-ant-your-key-here
```

### 3. Start the Server

```bash
npm run dev
```

You should see:

```
============================================================
Agentic Codex Backend Server
============================================================
HTTP Server: http://localhost:3001
WebSocket Server: ws://localhost:3001
Environment: development
Orchestrator Model: claude-opus-4-5-20251101
Subagent Model: claude-sonnet-4-5-20250929
Context Reducer Model: claude-3-5-haiku-20241022
============================================================
Ready to accept connections!
============================================================
```

### 4. Test the Server

**Health Check:**

```bash
curl http://localhost:3001/health
```

**Create a Session:**

```bash
curl -X POST http://localhost:3001/api/sessions \
  -H "Content-Type: application/json" \
  -d '{"workingDirectory": "/Users/Apple/workspace"}'
```

Save the returned `sessionId`.

**Execute a Task:**

```bash
curl -X POST http://localhost:3001/api/sessions/YOUR_SESSION_ID/execute \
  -H "Content-Type: application/json" \
  -d '{"task": "List all TypeScript files in the current directory"}'
```

### 5. Watch Real-Time Events

Open your browser console and run:

```javascript
const ws = new WebSocket('ws://localhost:3001?sessionId=YOUR_SESSION_ID');

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log(data.type, data);
};
```

Then execute a task from another terminal and watch the events stream in real-time!

## Example Tasks

Try these tasks to see the system in action:

1. **File Exploration:**
   ```
   "Find all package.json files in the project and list their dependencies"
   ```

2. **Code Editing:**
   ```
   "Create a new file called hello.ts with a simple greeting function"
   ```

3. **Shell Execution:**
   ```
   "Run npm install and report the results"
   ```

4. **Research:**
   ```
   "Analyze the project structure and tell me what kind of application this is"
   ```

5. **Complex Task:**
   ```
   "Add TypeScript type checking to all JavaScript files in the src directory"
   ```

## What's Happening Behind the Scenes

When you execute a task:

1. **Orchestrator** (Claude Opus 4.5) analyzes your request
2. **Subagents** are spawned to handle specific subtasks:
   - File-explorer reads and searches files
   - Code-editor creates/modifies files
   - Shell-executor runs commands
   - Researcher analyzes patterns
3. **Context Reducer** (Claude Haiku) summarizes each subagent's output
4. **Streaming Manager** broadcasts all events to your WebSocket
5. **Orchestrator** synthesizes results into a final response

## Troubleshooting

**Server won't start:**
- Check that port 3001 is not already in use
- Verify your `ANTHROPIC_API_KEY` is set correctly

**No WebSocket events:**
- Make sure you're connecting with the correct `sessionId`
- Check browser console for connection errors

**Task execution fails:**
- Check server logs for detailed error messages
- Verify the working directory exists and is accessible
- Ensure you have necessary file permissions

## Next Steps

- Read the full [README.md](./README.md) for detailed documentation
- Explore the [API endpoints](#api-endpoints)
- Build a frontend to connect to the backend
- Customize subagent system prompts in `src/agents/subagent.ts`
- Add new tools in `src/tools/`

## Need Help?

Check the logs - the server provides detailed logging of all operations:

```bash
npm run dev  # Watch the logs as tasks execute
```

Happy coding with Agentic Codex!
