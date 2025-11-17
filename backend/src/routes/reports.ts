import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = express.Router();
const prisma = new PrismaClient();

// Generate Balance Sheet
router.get('/balance-sheet', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId, asOfDate } = req.query;

    if (!companyId) {
      return res.status(400).json({
        error: { message: 'Company ID is required' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: companyId as string
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    const reportDate = asOfDate ? new Date(asOfDate as string) : new Date();

    // Get all accounts with their balances
    const accounts = await prisma.account.findMany({
      where: {
        companyId: companyId as string,
        isActive: true
      },
      orderBy: [
        { type: 'asc' },
        { code: 'asc' }
      ]
    });

    // Calculate balances for each account
    const accountBalances = await Promise.all(
      accounts.map(async (account) => {
        const transactionLines = await prisma.transactionLine.findMany({
          where: {
            accountId: account.id,
            transaction: {
              date: {
                lte: reportDate
              }
            }
          }
        });

        let balance = 0;
        transactionLines.forEach(line => {
          balance += Number(line.debit) - Number(line.credit);
        });

        // For credit-based accounts, invert the balance
        const creditBasedAccounts = ['LIABILITY', 'EQUITY', 'REVENUE'];
        if (creditBasedAccounts.includes(account.type)) {
          balance = -balance;
        }

        return {
          ...account,
          balance
        };
      })
    );

    // Group accounts by type
    const assets = accountBalances.filter(acc => acc.type === 'ASSET');
    const liabilities = accountBalances.filter(acc => acc.type === 'LIABILITY');
    const equity = accountBalances.filter(acc => acc.type === 'EQUITY');

    const totalAssets = assets.reduce((sum, acc) => sum + acc.balance, 0);
    const totalLiabilities = liabilities.reduce((sum, acc) => sum + acc.balance, 0);
    const totalEquity = equity.reduce((sum, acc) => sum + acc.balance, 0);

    const balanceSheet = {
      reportDate,
      company: {
        id: companyId,
        // Add company details if needed
      },
      assets: {
        accounts: assets,
        total: totalAssets
      },
      liabilities: {
        accounts: liabilities,
        total: totalLiabilities
      },
      equity: {
        accounts: equity,
        total: totalEquity
      },
      totalLiabilitiesAndEquity: totalLiabilities + totalEquity,
      isBalanced: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01
    };

    res.json(balanceSheet);
  } catch (error) {
    console.error('Generate balance sheet error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Generate Profit & Loss Statement
router.get('/profit-loss', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId, startDate, endDate } = req.query;

    if (!companyId) {
      return res.status(400).json({
        error: { message: 'Company ID is required' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: companyId as string
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    const reportStartDate = startDate ? new Date(startDate as string) : new Date(new Date().getFullYear(), 0, 1);
    const reportEndDate = endDate ? new Date(endDate as string) : new Date();

    // Get revenue and expense accounts
    const revenueAccounts = await prisma.account.findMany({
      where: {
        companyId: companyId as string,
        type: 'REVENUE',
        isActive: true
      },
      orderBy: { code: 'asc' }
    });

    const expenseAccounts = await prisma.account.findMany({
      where: {
        companyId: companyId as string,
        type: 'EXPENSE',
        isActive: true
      },
      orderBy: { code: 'asc' }
    });

    // Calculate revenue and expense amounts
    const calculateAccountAmount = async (account: any, isRevenue: boolean) => {
      const transactionLines = await prisma.transactionLine.findMany({
        where: {
          accountId: account.id,
          transaction: {
            date: {
              gte: reportStartDate,
              lte: reportEndDate
            }
          }
        }
      });

      let balance = 0;
      transactionLines.forEach(line => {
        balance += Number(line.debit) - Number(line.credit);
      });

      // For revenue accounts, invert the balance (they have normal credit balance)
      if (isRevenue) {
        balance = -balance;
      }

      return {
        ...account,
        amount: balance
      };
    };

    const revenueAmounts = await Promise.all(
      revenueAccounts.map(account => calculateAccountAmount(account, true))
    );

    const expenseAmounts = await Promise.all(
      expenseAccounts.map(account => calculateAccountAmount(account, false))
    );

    const totalRevenue = revenueAmounts.reduce((sum, acc) => sum + acc.amount, 0);
    const totalExpenses = expenseAmounts.reduce((sum, acc) => sum + acc.amount, 0);
    const netIncome = totalRevenue - totalExpenses;

    const profitLoss = {
      period: {
        startDate: reportStartDate,
        endDate: reportEndDate
      },
      company: {
        id: companyId
      },
      revenue: {
        accounts: revenueAmounts,
        total: totalRevenue
      },
      expenses: {
        accounts: expenseAmounts,
        total: totalExpenses
      },
      netIncome
    };

    res.json(profitLoss);
  } catch (error) {
    console.error('Generate profit & loss error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Generate Cash Flow Statement
router.get('/cash-flow', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId, startDate, endDate } = req.query;

    if (!companyId) {
      return res.status(400).json({
        error: { message: 'Company ID is required' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: companyId as string
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    const reportStartDate = startDate ? new Date(startDate as string) : new Date(new Date().getFullYear(), 0, 1);
    const reportEndDate = endDate ? new Date(endDate as string) : new Date();

    // Get cash and bank accounts
    const cashAccounts = await prisma.account.findMany({
      where: {
        companyId: companyId as string,
        type: 'ASSET',
        subtype: {
          in: ['CASH', 'BANK']
        },
        isActive: true
      }
    });

    // Get cash-related transactions
    const cashTransactions = await prisma.transaction.findMany({
      where: {
        companyId: companyId as string,
        date: {
          gte: reportStartDate,
          lte: reportEndDate
        },
        lines: {
          some: {
            account: {
              subtype: {
                in: ['CASH', 'BANK']
              }
            }
          }
        }
      },
      include: {
        lines: {
          include: {
            account: true
          }
        }
      }
    });

    // Categorize cash flows
    let operatingCashFlow = 0;
    let investingCashFlow = 0;
    let financingCashFlow = 0;

    cashTransactions.forEach(transaction => {
      const cashLines = transaction.lines.filter(line => 
        ['CASH', 'BANK'].includes(line.account.subtype || '')
      );

      cashLines.forEach(cashLine => {
        const cashChange = Number(cashLine.debit) - Number(cashLine.credit);
        
        // Simple categorization - this could be more sophisticated
        if (transaction.type === 'INCOME' || transaction.type === 'EXPENSE') {
          operatingCashFlow += cashChange;
        } else if (transaction.type === 'ADJUSTMENT') {
          // Look at the non-cash side to determine category
          const nonCashLines = transaction.lines.filter(line => 
            !['CASH', 'BANK'].includes(line.account.subtype || '')
          );
          
          if (nonCashLines.some(line => ['FIXED_ASSET'].includes(line.account.subtype || ''))) {
            investingCashFlow += cashChange;
          } else if (nonCashLines.some(line => ['LONG_TERM_LIABILITY', 'COMMON_STOCK'].includes(line.account.subtype || ''))) {
            financingCashFlow += cashChange;
          } else {
            operatingCashFlow += cashChange;
          }
        }
      });
    });

    const cashFlow = {
      period: {
        startDate: reportStartDate,
        endDate: reportEndDate
      },
      company: {
        id: companyId
      },
      operatingCashFlow,
      investingCashFlow,
      financingCashFlow,
      netCashFlow: operatingCashFlow + investingCashFlow + financingCashFlow
    };

    res.json(cashFlow);
  } catch (error) {
    console.error('Generate cash flow error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get Trial Balance
router.get('/trial-balance', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId, asOfDate } = req.query;

    if (!companyId) {
      return res.status(400).json({
        error: { message: 'Company ID is required' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: companyId as string
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    const reportDate = asOfDate ? new Date(asOfDate as string) : new Date();

    // Get all active accounts
    const accounts = await prisma.account.findMany({
      where: {
        companyId: companyId as string,
        isActive: true
      },
      orderBy: [
        { type: 'asc' },
        { code: 'asc' }
      ]
    });

    // Calculate trial balance for each account
    const trialBalanceAccounts = await Promise.all(
      accounts.map(async (account) => {
        const transactionLines = await prisma.transactionLine.findMany({
          where: {
            accountId: account.id,
            transaction: {
              date: {
                lte: reportDate
              }
            }
          }
        });

        let totalDebits = 0;
        let totalCredits = 0;

        transactionLines.forEach(line => {
          totalDebits += Number(line.debit);
          totalCredits += Number(line.credit);
        });

        return {
          id: account.id,
          code: account.code,
          name: account.name,
          type: account.type,
          subtype: account.subtype,
          totalDebits,
          totalCredits,
          balance: totalDebits - totalCredits
        };
      })
    );

    const totalDebits = trialBalanceAccounts.reduce((sum, acc) => sum + acc.totalDebits, 0);
    const totalCredits = trialBalanceAccounts.reduce((sum, acc) => sum + acc.totalCredits, 0);

    const trialBalance = {
      reportDate,
      company: {
        id: companyId
      },
      accounts: trialBalanceAccounts,
      totalDebits,
      totalCredits,
      isBalanced: Math.abs(totalDebits - totalCredits) < 0.01
    };

    res.json(trialBalance);
  } catch (error) {
    console.error('Generate trial balance error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get General Ledger
router.get('/general-ledger', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId, accountId, startDate, endDate, page = '1', limit = '100' } = req.query;

    if (!companyId) {
      return res.status(400).json({
        error: { message: 'Company ID is required' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: companyId as string
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const where: any = {
      companyId: companyId as string
    };

    if (accountId) {
      where.lines = {
        some: {
          accountId: accountId as string
        }
      };
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate as string);
      if (endDate) where.date.lte = new Date(endDate as string);
    }

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        skip,
        take,
        orderBy: { date: 'desc' },
        include: {
          lines: {
            include: {
              account: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                  type: true
                }
              }
            }
          },
          customer: {
            select: {
              id: true,
              name: true
            }
          },
          vendor: {
            select: {
              id: true,
              name: true
            }
          }
        }
      }),
      prisma.transaction.count({ where })
    ]);

    const generalLedger = {
      transactions,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    };

    res.json(generalLedger);
  } catch (error) {
    console.error('Generate general ledger error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

export default router;