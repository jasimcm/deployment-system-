#!/bin/bash

echo "╔═══════════════════════════════════════════════════════╗"
echo "║     GWS Deployment System - Quick Setup               ║"
echo "╚═══════════════════════════════════════════════════════╝"
echo ""

# Check Node.js installation
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    echo "   Visit: https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18 or higher is required."
    echo "   Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
npm install

if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo "✅ Dependencies installed"
echo ""

# Setup environment
if [ ! -f .env ]; then
    echo "⚙️  Creating .env file from template..."
    cp .env.example .env
    echo "✅ .env file created"
    echo ""
    echo "⚠️  IMPORTANT: Edit .env file and add your cloud provider API key"
    echo "   Example: CLOUD_API_KEY=your_api_key_here"
    echo ""
else
    echo "✅ .env file already exists"
fi

# Make CLI executable
chmod +x cli.js

echo ""
echo "╔═══════════════════════════════════════════════════════╗"
echo "║              Setup Complete! 🎉                       ║"
echo "╚═══════════════════════════════════════════════════════╝"
echo ""
echo "Next steps:"
echo ""
echo "1. Configure your API key:"
echo "   Edit .env and set CLOUD_API_KEY"
echo ""
echo "2. Start the API server:"
echo "   npm start"
echo ""
echo "3. Or use the CLI directly:"
echo "   ./cli.js deploy"
echo ""
echo "4. Or use Docker:"
echo "   docker-compose up -d"
echo ""
echo "For more information, see README.md"
echo ""
