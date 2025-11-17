import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = express.Router();
const prisma = new PrismaClient();

// Register a new user
router.post('/register', async (req, res) => {
  try {
    const { email, password, firstName, lastName, companyName } = req.body;

    // Validate input
    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({
        error: { message: 'Email, password, first name, and last name are required' }
      });
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return res.status(409).json({
        error: { message: 'User with this email already exists' }
      });
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName
      }
    });

    // If company name provided, create company and add user as owner
    if (companyName) {
      const company = await prisma.company.create({
        data: {
          name: companyName,
          legalName: companyName
        }
      });

      await prisma.companyUser.create({
        data: {
          userId: user.id,
          companyId: company.id,
          role: 'OWNER'
        }
      });

      // Create default chart of accounts
      await createDefaultChartOfAccounts(company.id);
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET!,
      { expiresIn: '24h' }
    );

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    res.status(201).json({
      message: 'User registered successfully',
      user: userWithoutPassword,
      token
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      error: { message: 'Internal server error during registration' }
    });
  }
});

// Login user
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: { message: 'Email and password are required' }
      });
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        companyUsers: {
          include: {
            company: true
          }
        }
      }
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        error: { message: 'Invalid credentials' }
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        error: { message: 'Invalid credentials' }
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET!,
      { expiresIn: '24h' }
    );

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    res.json({
      message: 'Login successful',
      user: userWithoutPassword,
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      error: { message: 'Internal server error during login' }
    });
  }
});

// Get current user profile
router.get('/me', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        companyUsers: {
          include: {
            company: true
          }
        }
      }
    });

    if (!user) {
      return res.status(404).json({
        error: { message: 'User not found' }
      });
    }

    const { password: _, ...userWithoutPassword } = user;
    res.json(userWithoutPassword);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Update user profile
router.put('/me', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { firstName, lastName } = req.body;
    const userId = req.user!.id;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(firstName && { firstName }),
        ...(lastName && { lastName })
      },
      include: {
        companyUsers: {
          include: {
            company: true
          }
        }
      }
    });

    const { password: _, ...userWithoutPassword } = updatedUser;
    res.json({
      message: 'Profile updated successfully',
      user: userWithoutPassword
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Change password
router.put('/change-password', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user!.id;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        error: { message: 'Current password and new password are required' }
      });
    }

    // Get current user
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      return res.status(404).json({
        error: { message: 'User not found' }
      });
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isCurrentPasswordValid) {
      return res.status(401).json({
        error: { message: 'Current password is incorrect' }
      });
    }

    // Hash new password
    const saltRounds = 12;
    const hashedNewPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update password
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedNewPassword }
    });

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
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