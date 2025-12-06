# CLAUDE.md - Agentic Codex

## Project Overview

Agentic Codex is an AI coding agent with a unique orchestrator/subagent architecture. The key innovation is **ruthless context reduction** - subagents perform focused tasks and their outputs are aggressively summarized before feeding back to the orchestrator.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    ORCHESTRATOR AGENT                        │
│  - Manages overall task coordination                         │
│  - Maintains minimal, focused context                        │
│  - Spawns subagents for parallelizable work                  │
└─────────────────────────────────────────────────────────────┘
         │              │              │              │
         ▼              ▼              ▼              ▼
    ┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────┐
    │ File    │   │ Shell   │   │ Code    │   │Research │
    │ Explorer│   │ Executor│   │ Editor  │   │ Agent   │
    └────┬────┘   └────┬────┘   └────┬────┘   └────┬────┘
         │              │              │              │
         └──────────────┴──────────────┴──────────────┘
                              │
                    ┌─────────▼─────────┐
                    │ CONTEXT REDUCER   │
                    │ (Ruthless Summary)│
                    └─────────┬─────────┘
                              │
                    ┌─────────▼─────────┐
                    │ Back to Orchestrator│
                    │ (Condensed Context) │
                    └─────────────────────┘
```

## Key Concepts

### Ruthless Context Reduction
When a subagent completes, its full output (which may be hundreds of lines) is reduced to:
- Key findings (max 3-5 bullet points)
- Files modified (paths only)
- Errors encountered (if any)
- Actionable next steps

This keeps the orchestrator's context window clean and focused.

### Parallelizable Subagents
The orchestrator can spawn multiple subagents simultaneously:
- Each subagent has its own isolated context
- Subagents stream their progress to the UI independently
- Results are collected and reduced before orchestrator continues

## Tech Stack

- **Backend**: Node.js, Express, WebSocket, Vercel AI SDK
- **Frontend**: React, Vite, TailwindCSS, Framer Motion
- **LLM**: Anthropic Claude (via @ai-sdk/anthropic)

## Directory Structure

```
/backend
  /src
    /agents      - Orchestrator and subagent logic
    /tools       - File, shell, and edit tools
    /context     - Context reduction engine
    /streaming   - WebSocket streaming manager

/frontend
  /src
    /components  - React components
    /hooks       - Custom hooks for WebSocket and state
```

## Development Commands

```bash
# Install all dependencies
npm install

# Run both backend and frontend
npm run dev

# Run individually
npm run dev:backend
npm run dev:frontend
```

## Environment Variables

Create a `.env` file in `/backend`:
```
ANTHROPIC_API_KEY=your-key-here
```
