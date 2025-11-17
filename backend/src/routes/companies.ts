import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest, requireCompanyAccess } from '../middleware/auth';

const router = express.Router();
const prisma = new PrismaClient();

// Get all companies for the current user
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const companies = await prisma.companyUser.findMany({
      where: {
        userId: req.user!.id
      },
      include: {
        company: {
          include: {
            _count: {
              select: {
                customers: true,
                vendors: true,
                invoices: true,
                bills: true,
                accounts: true
              }
            }
          }
        }
      }
    });

    res.json(companies.map(cu => ({
      ...cu.company,
      role: cu.role,
      joinedAt: cu.createdAt
    })));
  } catch (error) {
    console.error('Get companies error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get company by ID
router.get('/:companyId', authenticateToken, requireCompanyAccess, async (req: AuthRequest, res) => {
  try {
    const { companyId } = req.params;

    const company = await prisma.company.findUnique({
      where: { id: companyId },
      include: {
        _count: {
          select: {
            customers: true,
            vendors: true,
            invoices: true,
            bills: true,
            accounts: true,
            companyUsers: true
          }
        }
      }
    });

    if (!company) {
      return res.status(404).json({
        error: { message: 'Company not found' }
      });
    }

    res.json(company);
  } catch (error) {
    console.error('Get company error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Create new company
router.post('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { name, legalName, taxId, phone, email, website, address, currency, fiscalYearStart } = req.body;

    if (!name) {
      return res.status(400).json({
        error: { message: 'Company name is required' }
      });
    }

    const company = await prisma.company.create({
      data: {
        name,
        legalName,
        taxId,
        phone,
        email,
        website,
        address,
        currency,
        fiscalYearStart
      }
    });

    // Add user as owner
    await prisma.companyUser.create({
      data: {
        userId: req.user!.id,
        companyId: company.id,
        role: 'OWNER'
      }
    });

    // Create default chart of accounts
    await createDefaultChartOfAccounts(company.id);

    res.status(201).json({
      message: 'Company created successfully',
      company
    });
  } catch (error) {
    console.error('Create company error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Update company
router.put('/:companyId', authenticateToken, requireCompanyAccess, async (req: AuthRequest, res) => {
  try {
    const { companyId } = req.params;
    const { name, legalName, taxId, phone, email, website, address, currency, fiscalYearStart } = req.body;

    // Check if user has admin or owner role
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
        error: { message: 'Insufficient permissions to update company' }
      });
    }

    const updatedCompany = await prisma.company.update({
      where: { id: companyId },
      data: {
        ...(name && { name }),
        ...(legalName && { legalName }),
        ...(taxId !== undefined && { taxId }),
        ...(phone !== undefined && { phone }),
        ...(email !== undefined && { email }),
        ...(website !== undefined && { website }),
        ...(address !== undefined && { address }),
        ...(currency && { currency }),
        ...(fiscalYearStart && { fiscalYearStart })
      }
    });

    res.json({
      message: 'Company updated successfully',
      company: updatedCompany
    });
  } catch (error) {
    console.error('Update company error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get company users
router.get('/:companyId/users', authenticateToken, requireCompanyAccess, async (req: AuthRequest, res) => {
  try {
    const { companyId } = req.params;

    const companyUsers = await prisma.companyUser.findMany({
      where: { companyId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
            isActive: true,
            createdAt: true
          }
        }
      }
    });

    res.json(companyUsers.map(cu => ({
      id: cu.id,
      role: cu.role,
      joinedAt: cu.createdAt,
      user: cu.user
    })));
  } catch (error) {
    console.error('Get company users error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Invite user to company
router.post('/:companyId/users', authenticateToken, requireCompanyAccess, async (req: AuthRequest, res) => {
  try {
    const { companyId } = req.params;
    const { email, role } = req.body;

    if (!email || !role) {
      return res.status(400).json({
        error: { message: 'Email and role are required' }
      });
    }

    // Check if user has admin or owner role
    const inviterCompanyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId
        }
      }
    });

    if (!inviterCompanyUser || !['OWNER', 'ADMIN'].includes(inviterCompanyUser.role)) {
      return res.status(403).json({
        error: { message: 'Insufficient permissions to invite users' }
      });
    }

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return res.status(404).json({
        error: { message: 'User with this email does not exist' }
      });
    }

    // Check if user is already in company
    const existingCompanyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: user.id,
          companyId
        }
      }
    });

    if (existingCompanyUser) {
      return res.status(409).json({
        error: { message: 'User is already a member of this company' }
      });
    }

    // Add user to company
    const companyUser = await prisma.companyUser.create({
      data: {
        userId: user.id,
        companyId,
        role
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
            isActive: true
          }
        }
      }
    });

    res.status(201).json({
      message: 'User added to company successfully',
      companyUser
    });
  } catch (error) {
    console.error('Add company user error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Remove user from company
router.delete('/:companyId/users/:userId', authenticateToken, requireCompanyAccess, async (req: AuthRequest, res) => {
  try {
    const { companyId, userId } = req.params;

    // Check if current user has admin or owner role
    const currentUserCompanyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId
        }
      }
    });

    if (!currentUserCompanyUser || !['OWNER', 'ADMIN'].includes(currentUserCompanyUser.role)) {
      return res.status(403).json({
        error: { message: 'Insufficient permissions to remove users' }
      });
    }

    // Don't allow removing owners unless you're also an owner
    const targetUserCompanyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId,
          companyId
        }
      }
    });

    if (!targetUserCompanyUser) {
      return res.status(404).json({
        error: { message: 'User not found in company' }
      });
    }

    if (targetUserCompanyUser.role === 'OWNER' && currentUserCompanyUser.role !== 'OWNER') {
      return res.status(403).json({
        error: { message: 'Only owners can remove other owners' }
      });
    }

    // Remove user from company
    await prisma.companyUser.delete({
      where: {
        userId_companyId: {
          userId,
          companyId
        }
      }
    });

    res.json({
      message: 'User removed from company successfully'
    });
  } catch (error) {
    console.error('Remove company user error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Helper function to create default chart of accounts
async function createDefaultChartOfAccounts(companyId: string) {
  const defaultAccounts = [
    // Assets
    { code: '1000', name: 'Cash', type: 'ASSET' as const, subtype: 'CURRENT_ASSET' as const },
    { code: '1100', name: 'Accounts Receivable', type: 'ASSET' as const, subtype: 'ACCOUNTS_RECEIVABLE' as const },
    { code: '1200', name: 'Inventory', type: 'ASSET' as const, subtype: 'INVENTORY' as const },
    { code: '1500', name: 'Equipment', type: 'ASSET' as const, subtype: 'FIXED_ASSET' as const },
    { code: '1600', name: 'Accumulated Depreciation', type: 'ASSET' as const, subtype: 'FIXED_ASSET' as const },
    
    // Liabilities
    { code: '2000', name: 'Accounts Payable', type: 'LIABILITY' as const, subtype: 'ACCOUNTS_PAYABLE' as const },
    { code: '2100', name: 'Accrued Expenses', type: 'LIABILITY' as const, subtype: 'CURRENT_LIABILITY' as const },
    { code: '2500', name: 'Long-term Debt', type: 'LIABILITY' as const, subtype: 'LONG_TERM_LIABILITY' as const },
    
    // Equity
    { code: '3000', name: 'Common Stock', type: 'EQUITY' as const, subtype: 'COMMON_STOCK' as const },
    { code: '3100', name: 'Retained Earnings', type: 'EQUITY' as const, subtype: 'RETAINED_EARNINGS' as const },
    
    // Revenue
    { code: '4000', name: 'Sales Revenue', type: 'REVENUE' as const, subtype: 'SALES_REVENUE' as const },
    { code: '4100', name: 'Service Revenue', type: 'REVENUE' as const, subtype: 'SERVICE_REVENUE' as const },
    { code: '4200', name: 'Other Revenue', type: 'REVENUE' as const, subtype: 'OTHER_REVENUE' as const },
    
    // Expenses
    { code: '5000', name: 'Cost of Goods Sold', type: 'EXPENSE' as const, subtype: 'COST_OF_GOODS_SOLD' as const },
    { code: '6000', name: 'Salaries and Wages', type: 'EXPENSE' as const, subtype: 'OPERATING_EXPENSE' as const },
    { code: '6100', name: 'Rent Expense', type: 'EXPENSE' as const, subtype: 'OPERATING_EXPENSE' as const },
    { code: '6200', name: 'Utilities Expense', type: 'EXPENSE' as const, subtype: 'OPERATING_EXPENSE' as const },
    { code: '6300', name: 'Depreciation Expense', type: 'EXPENSE' as const, subtype: 'DEPRECIATION_EXPENSE' as const },
    { code: '6400', name: 'Interest Expense', type: 'EXPENSE' as const, subtype: 'INTEREST_EXPENSE' as const },
    { code: '6500', name: 'Tax Expense', type: 'EXPENSE' as const, subtype: 'TAX_EXPENSE' as const },
  ];

  await prisma.account.createMany({
    data: defaultAccounts.map(account => ({
      ...account,
      companyId
    }))
  });
}

export default router;