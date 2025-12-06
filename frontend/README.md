# Agentic Codex Frontend

A beautiful, modern frontend for the Agentic Codex AI coding agent built with React, TypeScript, and TailwindCSS.

## Features

- **Real-time Communication**: WebSocket connection for streaming responses
- **Beautiful Dark Theme**: Modern IDE-style dark theme with cyan accents
- **Subagent Management**: Real-time monitoring of subagents in a collapsible sidebar
- **Tool Call Visualization**: Expandable cards showing tool arguments and results
- **Streaming Text**: Character-by-character streaming with cursor animation
- **Responsive Design**: Smooth animations and transitions using Framer Motion

## Tech Stack

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **TailwindCSS** - Utility-first styling
- **Framer Motion** - Smooth animations
- **Lucide React** - Beautiful icons

## Installation

```bash
npm install
```

## Development

```bash
npm run dev
```

The app will be available at `http://localhost:3000`.

## Build

```bash
npm run build
```

## Preview Production Build

```bash
npm run preview
```

## Project Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── ChatPanel.tsx          # Main orchestrator chat interface
│   │   ├── MessageBubble.tsx      # Individual chat message
│   │   ├── ToolCallDisplay.tsx    # Tool call visualization
│   │   ├── SubagentSidebar.tsx    # Subagent container
│   │   ├── SubagentCard.tsx       # Individual subagent card
│   │   ├── InputBar.tsx           # Message input with send button
│   │   └── StreamingText.tsx      # Animated streaming text
│   ├── hooks/
│   │   ├── useWebSocket.ts        # WebSocket connection management
│   │   └── useAgentState.ts       # Agent state management
│   ├── types/
│   │   └── index.ts               # TypeScript type definitions
│   ├── App.tsx                    # Main application component
│   ├── main.tsx                   # Application entry point
│   └── index.css                  # Global styles and Tailwind imports
├── index.html
├── package.json
├── vite.config.ts
├── tailwind.config.js
├── tsconfig.json
└── README.md
```

## Design System

### Colors

- **Dark backgrounds**: `#0a0a0a`, `#1a1a1a`, `#2a2a2a`
- **Accent cyan**: `#00d9ff`
- **Soft white text**: Various shades of gray for hierarchy

### Key Components

#### ChatPanel
- Scrollable message list with auto-scroll
- Connection status indicator
- Processing status badge
- Welcome screen for empty state

#### MessageBubble
- User messages: Cyan gradient background
- Assistant messages: Dark card with tool calls
- Streaming text with cursor animation
- Expandable tool call displays

#### SubagentCard
- Status indicators (spinning loader, check, error)
- Collapsible details view
- Current task display
- Tool call history
- Real-time output streaming

#### InputBar
- Auto-growing textarea
- Keyboard shortcuts (Cmd+Enter)
- Send button with gradient
- Optional subagent spawn button

## WebSocket Protocol

The frontend expects WebSocket messages in the following format:

```typescript
{
  type: 'message' | 'message_chunk' | 'tool_call' | 'tool_result' | 'subagent_created' | 'subagent_update' | 'status_update',
  data: any
}
```

### Message Types

- **message**: Complete assistant message
- **message_chunk**: Streaming text chunk
- **tool_call**: New tool invocation
- **tool_result**: Tool execution result
- **subagent_created**: New subagent spawned
- **subagent_update**: Subagent status/output update
- **status_update**: Overall processing status

## Customization

### Tailwind Config

The theme can be customized in `tailwind.config.js`:

```javascript
colors: {
  dark: { /* dark theme colors */ },
  accent: { /* accent colors */ }
}
```

### WebSocket URL

The WebSocket URL can be changed in `App.tsx`:

```typescript
const { sendMessage } = useWebSocket({
  url: 'ws://localhost:8000/ws', // Change this
  // ...
});
```

## License

MIT
