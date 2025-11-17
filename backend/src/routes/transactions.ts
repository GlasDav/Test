import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = express.Router();
const prisma = new PrismaClient();

// Get all transactions for a company
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId, page = '1', limit = '50', type, startDate, endDate, accountId } = req.query;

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

    if (type) {
      where.type = type;
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate as string);
      if (endDate) where.date.lte = new Date(endDate as string);
    }

    if (accountId) {
      where.lines = {
        some: {
          accountId: accountId as string
        }
      };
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

    res.json({
      transactions,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get transaction by ID
router.get('/:transactionId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { transactionId } = req.params;

    const transaction = await prisma.transaction.findUnique({
      where: { id: transactionId },
      include: {
        company: true,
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
        customer: true,
        vendor: true
      }
    });

    if (!transaction) {
      return res.status(404).json({
        error: { message: 'Transaction not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: transaction.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    res.json(transaction);
  } catch (error) {
    console.error('Get transaction error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Create new transaction
router.post('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const {
      companyId,
      description,
      date,
      amount,
      currency,
      type,
      reference,
      customerId,
      vendorId,
      lines
    } = req.body;

    if (!companyId || !description || !date || !lines || !Array.isArray(lines) || lines.length === 0) {
      return res.status(400).json({
        error: { message: 'Company ID, description, date, and lines are required' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    // Validate that debits equal credits
    let totalDebits = 0;
    let totalCredits = 0;

    const validatedLines = lines.map((line: any) => {
      if (!line.accountId) {
        throw new Error('Each line must have an accountId');
      }

      const debit = Number(line.debit || 0);
      const credit = Number(line.credit || 0);

      if (debit > 0 && credit > 0) {
        throw new Error('Each line can have either debit or credit, not both');
      }

      totalDebits += debit;
      totalCredits += credit;

      return {
        accountId: line.accountId,
        description: line.description,
        debit,
        credit
      };
    });

    // Check if transaction is balanced
    if (Math.abs(totalDebits - totalCredits) > 0.01) {
      return res.status(400).json({
        error: { message: 'Transaction must be balanced (total debits must equal total credits)' }
      });
    }

    // Create transaction
    const transaction = await prisma.transaction.create({
      data: {
        companyId,
        description,
        date: new Date(date),
        amount: totalDebits, // Use total debits as the amount
        currency: currency || 'USD',
        type: type || 'ADJUSTMENT',
        reference,
        customerId,
        vendorId,
        lines: {
          create: validatedLines
        }
      },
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
    });

    res.status(201).json({
      message: 'Transaction created successfully',
      transaction
    });
  } catch (error: any) {
    console.error('Create transaction error:', error);
    res.status(500).json({
      error: { message: error.message || 'Internal server error' }
    });
  }
});

// Delete transaction
router.delete('/:transactionId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { transactionId } = req.params;

    // Get the transaction to verify company ownership
    const existingTransaction = await prisma.transaction.findUnique({
      where: { id: transactionId }
    });

    if (!existingTransaction) {
      return res.status(404).json({
        error: { message: 'Transaction not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: existingTransaction.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    // Check if user has admin or owner role
    if (!['OWNER', 'ADMIN'].includes(companyUser.role)) {
      return res.status(403).json({
        error: { message: 'Insufficient permissions to delete transactions' }
      });
    }

    // Delete transaction (cascade will delete lines)
    await prisma.transaction.delete({
      where: { id: transactionId }
    });

    res.json({
      message: 'Transaction deleted successfully'
    });
  } catch (error) {
    console.error('Delete transaction error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

export default router;