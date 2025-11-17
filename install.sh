#!/bin/bash

# Enterprise Accounting Software Installation Script

echo "🚀 Installing Enterprise Accounting Software..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed."
    exit 1
fi

# Check if PostgreSQL is installed (optional, can use Docker)
if ! command -v psql &> /dev/null; then
    echo "⚠️  PostgreSQL is not installed. You can use Docker to run PostgreSQL."
    echo "   Run: docker-compose up postgres -d"
fi

echo "✅ Prerequisites check passed!"

# Install dependencies
echo "📦 Installing dependencies..."
npm run install:all

# Generate Prisma client
echo "🔧 Generating Prisma client..."
cd backend && npx prisma generate

# Check if .env file exists in backend
if [ ! -f "backend/.env" ]; then
    echo "📝 Creating .env file in backend..."
    cp backend/.env.example backend/.env
    echo "⚠️  Please update backend/.env with your database configuration."
fi

echo ""
echo "🎉 Installation completed successfully!"
echo ""
echo "📋 Next steps:"
echo "1. Configure your database in backend/.env"
echo "2. Run database migrations: npm run db:migrate"
echo "3. Start the development server: npm run dev"
echo ""
echo "🌐 The application will be available at:"
echo "   Frontend: http://localhost:3000"
echo "   Backend API: http://localhost:3001"
echo "   Database Studio: npm run db:studio"
echo ""
echo "🐳 To run with Docker:"
echo "   docker-compose up"