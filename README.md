# Agentic Codex

A modern AI coding agent with an orchestrator/subagent architecture, featuring ruthless context reduction and parallelizable task execution.

## Overview

Agentic Codex reimagines how AI coding agents manage context and parallelism. Instead of a single agent with an ever-growing context window, we use an **orchestrator** that delegates focused tasks to **subagents**. Each subagent's output is ruthlessly condensed before returning to the orchestrator, keeping the main context clean and relevant.

### Key Features

- **Orchestrator Agent**: Central coordinator that manages task flow and maintains minimal context
- **Parallelizable Subagents**: Spawn multiple agents simultaneously for independent tasks
- **Ruthless Context Reduction**: Subagent outputs are summarized to essential findings only
- **Real-time Streaming**: All tool calls and responses stream to the UI via WebSocket
- **Modern UI**: Dark-themed, sleek interface with dedicated subagent panels

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    ORCHESTRATOR AGENT                        │
│  Manages context • Delegates tasks • Coordinates results     │
└─────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
         [Subagent 1]    [Subagent 2]    [Subagent N]
         Parallel execution with isolated contexts
              │               │               │
              └───────────────┼───────────────┘
                              ▼
                    [Context Reducer]
                    Extracts only essential info
                              │
                              ▼
                    Back to Orchestrator
                    (Condensed summaries)
```

### Context Reduction Philosophy

Traditional coding agents suffer from context bloat - as conversations grow, relevant information gets buried. Our approach:

1. **Subagent Isolation**: Each subagent starts fresh with only its specific task
2. **Aggressive Summarization**: When complete, we extract:
   - Key findings (3-5 bullet points max)
   - Files changed (paths only)
   - Errors encountered
   - Recommended next steps
3. **Orchestrator Clarity**: The main agent never sees raw logs, full file contents, or intermediate steps

## Tech Stack

| Component | Technology |
|-----------|------------|
| Backend Runtime | Node.js + TypeScript |
| API Framework | Express |
| Real-time | WebSocket (ws) |
| LLM Integration | Vercel AI SDK (OpenAI default, Anthropic supported) |
| Frontend | React + TypeScript |
| Build Tool | Vite |
| Styling | TailwindCSS |
| Animations | Framer Motion |

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- OpenAI API key (default) or Anthropic API key

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/agentic-codex.git
cd agentic-codex

# Install dependencies
npm install

# Configure environment
cp backend/.env.example backend/.env
# Edit backend/.env and add your OPENAI_API_KEY (or ANTHROPIC_API_KEY)
```

### Provider Configuration

The system defaults to OpenAI but supports switching providers:

```bash
# In backend/.env

# Use OpenAI (default)
LLM_PROVIDER=openai
OPENAI_API_KEY=your-key-here

# Or use Anthropic
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=your-key-here
```

**Default models by provider:**
| Provider | Orchestrator | Subagent | Context Reducer |
|----------|--------------|----------|-----------------|
| OpenAI | gpt-4o | gpt-4o-mini | gpt-4o-mini |
| Anthropic | claude-opus-4-5 | claude-sonnet-4-5 | claude-3-5-haiku |

### Running the Application

```bash
# Start both backend and frontend
npm run dev

# Or run separately:
npm run dev:backend   # Starts on http://localhost:3001
npm run dev:frontend  # Starts on http://localhost:5173
```

Then open http://localhost:5173 in your browser.

## Usage

### Basic Interaction

Type your request in the main chat panel. The orchestrator will:
1. Analyze your request
2. Decide if subagents are needed
3. Spawn subagents for parallel work (visible in sidebar)
4. Collect and reduce results
5. Provide a focused response

### Manual Subagent Spawning

Click the "+" button in the subagent sidebar to manually spawn a subagent with a specific task. Useful for:
- Running independent explorations
- Parallel file searches
- Concurrent refactoring tasks

### Available Tools

The agent has access to:
- **readFile**: Read file contents
- **writeFile**: Create or overwrite files
- **editFile**: Make surgical edits via string replacement
- **listDirectory**: Browse directory structures
- **searchFiles**: Find files by pattern
- **executeCommand**: Run shell commands

## Project Structure

```
agentic-codex/
├── backend/
│   └── src/
│       ├── agents/        # Orchestrator and subagent logic
│       ├── tools/         # Tool implementations
│       ├── context/       # Context reduction engine
│       ├── streaming/     # WebSocket manager
│       └── index.ts       # Express server entry
├── frontend/
│   └── src/
│       ├── components/    # React components
│       ├── hooks/         # Custom hooks
│       └── types/         # TypeScript definitions
├── CLAUDE.md              # AI agent instructions
└── README.md
```

## Design Decisions

### Why Orchestrator + Subagents?

1. **Context Management**: Single agents accumulate cruft. Subagents start fresh.
2. **Parallelism**: Multiple subagents can work simultaneously
3. **Specialization**: Future subagents can be task-specific (testing, docs, refactoring)
4. **Debuggability**: Each subagent's work is visible and isolated

### Why Ruthless Context Reduction?

LLM context windows are precious. By aggressively summarizing:
- The orchestrator stays focused on the current goal
- Historical noise is eliminated
- Token costs are reduced
- Response quality improves

### UI Philosophy

- **Dark theme**: Easy on the eyes for extended coding sessions
- **Sidebar subagents**: Parallel work visible without cluttering main chat
- **Streaming everywhere**: Real-time feedback on all operations
- **Minimal chrome**: Content-first design

## AI Agent Usage

This project was developed with assistance from Claude Code (claude-opus-4-5-20251101). The development process involved:

1. **Architecture Planning**: Designed the orchestrator/subagent pattern collaboratively
2. **Parallel Implementation**: Used Claude's subagents to build backend and frontend simultaneously
3. **Iterative Refinement**: Reviewed and refined generated code

The `.claude/` directory contains the Claude Code configuration used during development.

## License

MIT License - See LICENSE file for details.

## Acknowledgments

- Built for HumanLayer take-home assessment
- Powered by Anthropic Claude
- UI inspired by modern IDE aesthetics
