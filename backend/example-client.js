/**
 * Example client script to demonstrate the Agentic Codex backend API
 *
 * Usage:
 *   node example-client.js "Your task here"
 *
 * Example:
 *   node example-client.js "List all TypeScript files in the current directory"
 */

import WebSocket from 'ws';

const BASE_URL = 'http://localhost:3001';
const WS_URL = 'ws://localhost:3001';

async function main() {
  const task = process.argv[2] || 'List all files in the current directory';
  const workingDirectory = process.argv[3] || process.cwd();

  console.log('='.repeat(60));
  console.log('Agentic Codex Example Client');
  console.log('='.repeat(60));
  console.log(`Task: ${task}`);
  console.log(`Working Directory: ${workingDirectory}`);
  console.log('='.repeat(60));

  try {
    // 1. Create a session
    console.log('\n[1/4] Creating session...');
    const sessionResponse = await fetch(`${BASE_URL}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workingDirectory }),
    });

    if (!sessionResponse.ok) {
      throw new Error(`Failed to create session: ${sessionResponse.statusText}`);
    }

    const session = await sessionResponse.json();
    console.log(`✓ Session created: ${session.sessionId}`);

    // 2. Connect to WebSocket
    console.log('\n[2/4] Connecting to WebSocket...');
    const ws = new WebSocket(`${WS_URL}?sessionId=${session.sessionId}`);

    await new Promise((resolve, reject) => {
      ws.on('open', resolve);
      ws.on('error', reject);
    });

    console.log('✓ WebSocket connected');

    // 3. Listen for events
    console.log('\n[3/4] Listening for events...');
    console.log('-'.repeat(60));

    const events = [];

    ws.on('message', (data) => {
      const event = JSON.parse(data.toString());
      events.push(event);

      switch (event.type) {
        case 'connection_established':
          console.log(`✓ Connection established`);
          break;

        case 'agent_thinking':
          console.log(`💭 ${event.message}`);
          break;

        case 'subagent_spawned':
          console.log(`🤖 Spawned ${event.subagentType}: ${event.task.substring(0, 60)}...`);
          break;

        case 'tool_call':
          console.log(`🔧 Tool: ${event.tool}(${JSON.stringify(event.args).substring(0, 50)}...)`);
          break;

        case 'tool_result':
          const resultPreview = JSON.stringify(event.result).substring(0, 80);
          console.log(`   └─ Result: ${resultPreview}...`);
          break;

        case 'text_delta':
          process.stdout.write(event.delta);
          break;

        case 'subagent_completed':
          console.log(`✓ Subagent completed: ${event.subagentId.substring(0, 8)}...`);
          if (event.result.keyFindings.length > 0) {
            console.log(`   Findings:`);
            event.result.keyFindings.forEach((finding) => {
              console.log(`   - ${finding.substring(0, 70)}...`);
            });
          }
          if (event.result.fileChanges.length > 0) {
            console.log(`   File changes:`);
            event.result.fileChanges.forEach((change) => {
              console.log(`   - ${change.action}: ${change.path}`);
            });
          }
          break;

        case 'error':
          console.error(`❌ Error: ${event.error}`);
          if (event.details) {
            console.error(`   Details: ${event.details}`);
          }
          break;

        case 'task_completed':
          console.log(`\n${'='.repeat(60)}`);
          console.log(`✓ Task ${event.success ? 'completed successfully' : 'failed'}`);
          break;

        default:
          // Ignore unknown event types
          break;
      }
    });

    // 4. Execute the task
    console.log('\n[4/4] Executing task...');

    const executeResponse = await fetch(`${BASE_URL}/api/sessions/${session.sessionId}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task }),
    });

    if (!executeResponse.ok) {
      throw new Error(`Failed to execute task: ${executeResponse.statusText}`);
    }

    const result = await executeResponse.json();

    // Wait a moment for final WebSocket events
    await new Promise((resolve) => setTimeout(resolve, 1000));

    console.log('\n' + '='.repeat(60));
    console.log('FINAL RESULT');
    console.log('='.repeat(60));
    console.log(result.result);
    console.log('='.repeat(60));

    // Close WebSocket
    ws.close();

    // Clean up session
    console.log('\n[Cleanup] Deleting session...');
    await fetch(`${BASE_URL}/api/sessions/${session.sessionId}`, {
      method: 'DELETE',
    });
    console.log('✓ Session deleted');

    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('EVENT SUMMARY');
    console.log('='.repeat(60));
    const eventCounts = events.reduce((acc, event) => {
      acc[event.type] = (acc[event.type] || 0) + 1;
      return acc;
    }, {});

    Object.entries(eventCounts).forEach(([type, count]) => {
      console.log(`${type}: ${count}`);
    });
    console.log('='.repeat(60));

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  }
}

main();
