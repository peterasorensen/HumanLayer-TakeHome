import express, { Request, Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer } from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import { v4 as uuidv4 } from 'uuid';
import { createOrchestrator, Orchestrator } from './agents/orchestrator.js';
import { streamingManager } from './streaming/manager.js';
import { getProvider, getModelNames } from './providers/index.js';

// Load environment variables
dotenv.config();

// Validate required environment variables based on provider
const provider = getProvider();
if (provider === 'openai' && !process.env.OPENAI_API_KEY) {
  console.error('ERROR: OPENAI_API_KEY environment variable is required for OpenAI provider');
  console.error('Please set it in your .env file or environment');
  process.exit(1);
}
if (provider === 'anthropic' && !process.env.ANTHROPIC_API_KEY) {
  console.error('ERROR: ANTHROPIC_API_KEY environment variable is required for Anthropic provider');
  console.error('Please set it in your .env file or environment');
  process.exit(1);
}

const PORT = parseInt(process.env.PORT || '3001', 10);
const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Store active orchestrator sessions
const activeSessions = new Map<string, Orchestrator>();

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    activeSessions: activeSessions.size,
    connectedClients: streamingManager.getClientCount(),
  });
});

// Create a new session
app.post('/api/sessions', (req: Request, res: Response) => {
  try {
    const { workingDirectory } = req.body;

    const sessionId = uuidv4();
    const orchestrator = createOrchestrator({
      sessionId,
      workingDirectory: workingDirectory || process.cwd(),
    });

    activeSessions.set(sessionId, orchestrator);

    console.log(`Created new session: ${sessionId}`);

    res.json({
      sessionId,
      createdAt: new Date().toISOString(),
      workingDirectory: workingDirectory || process.cwd(),
    });
  } catch (error) {
    console.error('Error creating session:', error);
    res.status(500).json({
      error: 'Failed to create session',
      details: error instanceof Error ? error.message : String(error),
    });
  }
});

// Execute a task in a session
app.post('/api/sessions/:sessionId/execute', async (req: Request, res: Response): Promise<void> => {
  try {
    const { sessionId } = req.params;
    const { task } = req.body;

    if (!task || typeof task !== 'string') {
      res.status(400).json({
        error: 'Task is required and must be a string',
      });
      return;
    }

    const orchestrator = activeSessions.get(sessionId);

    if (!orchestrator) {
      res.status(404).json({
        error: 'Session not found',
        sessionId,
      });
      return;
    }

    console.log(`Executing task in session ${sessionId}: ${task.substring(0, 100)}...`);

    // Execute the task (this will stream events via WebSocket)
    const result = await orchestrator.execute(task);

    res.json({
      success: true,
      result,
      sessionId,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error executing task:', error);
    res.status(500).json({
      error: 'Failed to execute task',
      details: error instanceof Error ? error.message : String(error),
    });
  }
});

// Get session information
app.get('/api/sessions/:sessionId', (req: Request, res: Response): void => {
  try {
    const { sessionId } = req.params;
    const orchestrator = activeSessions.get(sessionId);

    if (!orchestrator) {
      res.status(404).json({
        error: 'Session not found',
        sessionId,
      });
      return;
    }

    res.json({
      sessionId,
      messageCount: orchestrator.getMessages().length,
      subagentResults: orchestrator.getSubagentResults().length,
    });
  } catch (error) {
    console.error('Error getting session info:', error);
    res.status(500).json({
      error: 'Failed to get session info',
      details: error instanceof Error ? error.message : String(error),
    });
  }
});

// Delete a session
app.delete('/api/sessions/:sessionId', (req: Request, res: Response): void => {
  try {
    const { sessionId } = req.params;
    const orchestrator = activeSessions.get(sessionId);

    if (!orchestrator) {
      res.status(404).json({
        error: 'Session not found',
        sessionId,
      });
      return;
    }

    orchestrator.cleanup();
    activeSessions.delete(sessionId);

    console.log(`Deleted session: ${sessionId}`);

    res.json({
      success: true,
      sessionId,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error deleting session:', error);
    res.status(500).json({
      error: 'Failed to delete session',
      details: error instanceof Error ? error.message : String(error),
    });
  }
});

// List all active sessions
app.get('/api/sessions', (_req: Request, res: Response) => {
  try {
    const sessions = Array.from(activeSessions.entries()).map(([sessionId, orchestrator]) => ({
      sessionId,
      messageCount: orchestrator.getMessages().length,
      subagentResults: orchestrator.getSubagentResults().length,
    }));

    res.json({
      sessions,
      count: sessions.length,
    });
  } catch (error) {
    console.error('Error listing sessions:', error);
    res.status(500).json({
      error: 'Failed to list sessions',
      details: error instanceof Error ? error.message : String(error),
    });
  }
});

// WebSocket connection handling
wss.on('connection', (ws: WebSocket, req) => {
  console.log('New WebSocket connection established');

  // Extract sessionId from query parameters if provided
  const url = new URL(req.url || '', `http://${req.headers.host}`);
  const sessionId = url.searchParams.get('sessionId') || undefined;

  // Register the client with the streaming manager
  const clientId = streamingManager.registerClient(ws, sessionId);

  // Send a welcome message
  ws.send(
    JSON.stringify({
      type: 'connection_established',
      clientId,
      sessionId,
      timestamp: Date.now(),
      message: 'Connected to Agentic Codex backend',
    })
  );

  console.log(`WebSocket client ${clientId} connected${sessionId ? ` (session: ${sessionId})` : ''}`);

  // Handle incoming messages (optional - for ping/pong or client requests)
  ws.on('message', (message: string) => {
    try {
      const data = JSON.parse(message.toString());

      if (data.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
      }
    } catch (error) {
      console.error('Error handling WebSocket message:', error);
    }
  });

  ws.on('close', () => {
    console.log(`WebSocket client ${clientId} disconnected`);
  });

  ws.on('error', (error) => {
    console.error(`WebSocket error for client ${clientId}:`, error);
  });
});

// Error handling middleware
app.use((err: Error, _req: Request, res: Response, _next: unknown) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    details: err.message,
  });
});

// Start the server
server.listen(PORT, () => {
  const models = getModelNames();
  console.log('='.repeat(60));
  console.log('Agentic Codex Backend Server');
  console.log('='.repeat(60));
  console.log(`HTTP Server: http://localhost:${PORT}`);
  console.log(`WebSocket Server: ws://localhost:${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`LLM Provider: ${getProvider().toUpperCase()}`);
  console.log(`Orchestrator Model: ${models.orchestrator}`);
  console.log(`Subagent Model: ${models.subagent}`);
  console.log(`Context Reducer Model: ${models.contextReducer}`);
  console.log('='.repeat(60));
  console.log('Available endpoints:');
  console.log('  GET    /health');
  console.log('  GET    /api/sessions');
  console.log('  POST   /api/sessions');
  console.log('  GET    /api/sessions/:sessionId');
  console.log('  POST   /api/sessions/:sessionId/execute');
  console.log('  DELETE /api/sessions/:sessionId');
  console.log('='.repeat(60));
  console.log('Ready to accept connections!');
  console.log('='.repeat(60));
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');

  server.close(() => {
    console.log('HTTP server closed');

    // Clean up all sessions
    activeSessions.forEach((orchestrator, sessionId) => {
      console.log(`Cleaning up session: ${sessionId}`);
      orchestrator.cleanup();
    });
    activeSessions.clear();

    // Close all WebSocket connections
    streamingManager.closeAll();

    console.log('Shutdown complete');
    process.exit(0);
  });

  // Force shutdown after 10 seconds
  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
});

process.on('SIGINT', () => {
  console.log('\nSIGINT received, shutting down gracefully...');
  process.emit('SIGTERM' as any);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection at:', promise, 'reason:', reason);
  process.exit(1);
});
