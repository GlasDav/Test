import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest, requireCompanyAccess } from '../middleware/auth';

const router = express.Router();
const prisma = new PrismaClient();

// Get all accounts for a company
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId } = req.query;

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

    const accounts = await prisma.account.findMany({
      where: {
        companyId: companyId as string,
        isActive: true
      },
      include: {
        children: {
          where: {
            isActive: true
          }
        }
      },
      orderBy: [
        { type: 'asc' },
        { code: 'asc' }
      ]
    });

    res.json(accounts);
  } catch (error) {
    console.error('Get accounts error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get account by ID
router.get('/:accountId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { accountId } = req.params;

    const account = await prisma.account.findUnique({
      where: { id: accountId },
      include: {
        company: true,
        parent: true,
        children: {
          where: {
            isActive: true
          }
        }
      }
    });

    if (!account) {
      return res.status(404).json({
        error: { message: 'Account not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: account.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    res.json(account);
  } catch (error) {
    console.error('Get account error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Create new account
router.post('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId, code, name, description, type, subtype, parentId } = req.body;

    if (!companyId || !code || !name || !type) {
      return res.status(400).json({
        error: { message: 'Company ID, code, name, and type are required' }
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

    if (!companyUser || !['OWNER', 'ADMIN'].includes(companyUser.role)) {
      return res.status(403).json({
        error: { message: 'Insufficient permissions to create accounts' }
      });
    }

    // Check if account code already exists for this company
    const existingAccount = await prisma.account.findUnique({
      where: {
        companyId_code: {
          companyId,
          code
        }
      }
    });

    if (existingAccount) {
      return res.status(409).json({
        error: { message: 'Account with this code already exists' }
      });
    }

    // If parentId is provided, verify it exists and belongs to the same company
    if (parentId) {
      const parentAccount = await prisma.account.findUnique({
        where: { id: parentId }
      });

      if (!parentAccount || parentAccount.companyId !== companyId) {
        return res.status(400).json({
          error: { message: 'Invalid parent account' }
        });
      }
    }

    const account = await prisma.account.create({
      data: {
        companyId,
        code,
        name,
        description,
        type,
        subtype,
        parentId
      },
      include: {
        parent: true,
        children: true
      }
    });

    res.status(201).json({
      message: 'Account created successfully',
      account
    });
  } catch (error) {
    console.error('Create account error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Update account
router.put('/:accountId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { accountId } = req.params;
    const { name, description, isActive, parentId } = req.body;

    // Get the account to verify company ownership
    const existingAccount = await prisma.account.findUnique({
      where: { id: accountId }
    });

    if (!existingAccount) {
      return res.status(404).json({
        error: { message: 'Account not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: existingAccount.companyId
        }
      }
    });

    if (!companyUser || !['OWNER', 'ADMIN'].includes(companyUser.role)) {
      return res.status(403).json({
        error: { message: 'Insufficient permissions to update accounts' }
      });
    }

    // If parentId is being updated, verify it exists and belongs to the same company
    if (parentId && parentId !== existingAccount.parentId) {
      const parentAccount = await prisma.account.findUnique({
        where: { id: parentId }
      });

      if (!parentAccount || parentAccount.companyId !== existingAccount.companyId) {
        return res.status(400).json({
          error: { message: 'Invalid parent account' }
        });
      }

      // Prevent circular references
      if (parentId === accountId) {
        return res.status(400).json({
          error: { message: 'Account cannot be its own parent' }
        });
      }
    }

    const updatedAccount = await prisma.account.update({
      where: { id: accountId },
      data: {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(isActive !== undefined && { isActive }),
        ...(parentId !== undefined && { parentId })
      },
      include: {
        parent: true,
        children: true
      }
    });

    res.json({
      message: 'Account updated successfully',
      account: updatedAccount
    });
  } catch (error) {
    console.error('Update account error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Delete account (soft delete by setting isActive to false)
router.delete('/:accountId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { accountId } = req.params;

    // Get the account to verify company ownership
    const existingAccount = await prisma.account.findUnique({
      where: { id: accountId },
      include: {
        children: true,
        invoiceLineItems: true,
        billLineItems: true,
        transactionLines: true
      }
    });

    if (!existingAccount) {
      return res.status(404).json({
        error: { message: 'Account not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: existingAccount.companyId
        }
      }
    });

    if (!companyUser || !['OWNER', 'ADMIN'].includes(companyUser.role)) {
      return res.status(403).json({
        error: { message: 'Insufficient permissions to delete accounts' }
      });
    }

    // Check if account has any transactions
    const hasTransactions = existingAccount.invoiceLineItems.length > 0 ||
                           existingAccount.billLineItems.length > 0 ||
                           existingAccount.transactionLines.length > 0;

    if (hasTransactions) {
      return res.status(400).json({
        error: { message: 'Cannot delete account with existing transactions' }
      });
    }

    // Check if account has children
    if (existingAccount.children.length > 0) {
      return res.status(400).json({
        error: { message: 'Cannot delete account with child accounts. Delete children first.' }
      });
    }

    // Soft delete by setting isActive to false
    await prisma.account.update({
      where: { id: accountId },
      data: { isActive: false }
    });

    res.json({
      message: 'Account deleted successfully'
    });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get account balance
router.get('/:accountId/balance', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { accountId } = req.params;
    const { asOfDate } = req.query;

    // Get the account to verify company ownership
    const account = await prisma.account.findUnique({
      where: { id: accountId }
    });

    if (!account) {
      return res.status(404).json({
        error: { message: 'Account not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: account.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    // Calculate balance based on transaction lines
    const transactionLines = await prisma.transactionLine.findMany({
      where: {
        accountId,
        transaction: {
          date: {
            lte: asOfDate ? new Date(asOfDate as string) : new Date()
          }
        }
      }
    });

    let balance = 0;
    transactionLines.forEach(line => {
      balance += Number(line.debit) - Number(line.credit);
    });

    // For credit-based accounts (liabilities, equity, revenue), invert the balance
    const creditBasedAccounts = ['LIABILITY', 'EQUITY', 'REVENUE'];
    if (creditBasedAccounts.includes(account.type)) {
      balance = -balance;
    }

    res.json({
      accountId,
      balance,
      asOfDate: asOfDate || new Date().toISOString(),
      currency: 'USD' // This should come from company settings
    });
  } catch (error) {
    console.error('Get account balance error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

export default router;