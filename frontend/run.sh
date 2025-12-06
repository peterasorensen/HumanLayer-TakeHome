#!/bin/bash

# Agentic Codex Frontend - Quick Start Script

echo "🚀 Agentic Codex Frontend Setup"
echo "================================"

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
else
    echo "✅ Dependencies already installed"
fi

echo ""
echo "🎨 Starting development server..."
echo "================================"
echo ""
echo "The app will be available at: http://localhost:3000"
echo "WebSocket will connect to: ws://localhost:8000/ws"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

npm run dev
