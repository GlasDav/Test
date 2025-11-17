# Enterprise Accounting Software

A streamlined enterprise accounting software tool designed as a modern alternative to Xero and Quickbooks.

## Features

- **Chart of Accounts Management**
- **Invoicing & Bill Management**
- **Bank Reconciliation**
- **Financial Reporting** (P&L, Balance Sheet, Cash Flow)
- **Customer & Vendor Management**
- **Journal Entries**
- **Tax Management**
- **Multi-currency Support**
- **Real-time Dashboard**
- **API-first Architecture**

## Tech Stack

- **Frontend**: React + TypeScript + Tailwind CSS
- **Backend**: Node.js + Express + TypeScript
- **Database**: PostgreSQL + Prisma ORM
- **Authentication**: JWT
- **Deployment**: Docker ready

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL
- npm or yarn

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm run install:all
   ```
3. Set up environment variables (see below)
4. Generate Prisma client:
   ```bash
   npm run db:generate
   ```
5. Run database migrations:
   ```bash
   npm run db:migrate
   ```
6. Start the development server:
   ```bash
   npm run dev
   ```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- Database Studio: http://localhost:5555 (when running `npm run db:studio`)

## Environment Variables

Create a `.env` file in the `backend` directory:

```env
DATABASE_URL="postgresql://username:password@localhost:5432/accounting_db"
JWT_SECRET="your-super-secret-jwt-key"
NODE_ENV="development"
PORT=3001
```

## Project Structure

```
├── frontend/          # React frontend application
├── backend/           # Node.js API server
├── shared/            # Shared types and utilities
├── docs/              # Documentation
└── docker-compose.yml # Docker configuration
```

## API Documentation

API documentation is available at `http://localhost:3001/api-docs` when running the development server.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details.