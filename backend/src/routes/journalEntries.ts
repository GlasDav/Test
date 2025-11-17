import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = express.Router();
const prisma = new PrismaClient();

// Get all journal entries for a company
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId, page = '1', limit = '50', startDate, endDate } = req.query;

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

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate as string);
      if (endDate) where.date.lte = new Date(endDate as string);
    }

    const [journalEntries, total] = await Promise.all([
      prisma.journalEntry.findMany({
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
          }
        }
      }),
      prisma.journalEntry.count({ where })
    ]);

    res.json({
      journalEntries,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get journal entries error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get journal entry by ID
router.get('/:entryId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { entryId } = req.params;

    const journalEntry = await prisma.journalEntry.findUnique({
      where: { id: entryId },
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
        }
      }
    });

    if (!journalEntry) {
      return res.status(404).json({
        error: { message: 'Journal entry not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: journalEntry.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    res.json(journalEntry);
  } catch (error) {
    console.error('Get journal entry error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Create new journal entry
router.post('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const {
      companyId,
      date,
      description,
      lines
    } = req.body;

    if (!companyId || !date || !lines || !Array.isArray(lines) || lines.length === 0) {
      return res.status(400).json({
        error: { message: 'Company ID, date, and lines are required' }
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

      if (debit === 0 && credit === 0) {
        throw new Error('Each line must have either a debit or credit amount');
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

    // Check if journal entry is balanced
    if (Math.abs(totalDebits - totalCredits) > 0.01) {
      return res.status(400).json({
        error: { message: 'Journal entry must be balanced (total debits must equal total credits)' }
      });
    }

    // Generate entry number
    const entryNumber = await generateJournalEntryNumber(companyId);

    // Create journal entry
    const journalEntry = await prisma.journalEntry.create({
      data: {
        companyId,
        entryNumber,
        date: new Date(date),
        description,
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
        }
      }
    });

    res.status(201).json({
      message: 'Journal entry created successfully',
      journalEntry
    });
  } catch (error: any) {
    console.error('Create journal entry error:', error);
    res.status(500).json({
      error: { message: error.message || 'Internal server error' }
    });
  }
});

// Delete journal entry
router.delete('/:entryId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { entryId } = req.params;

    // Get the journal entry to verify company ownership
    const existingJournalEntry = await prisma.journalEntry.findUnique({
      where: { id: entryId }
    });

    if (!existingJournalEntry) {
      return res.status(404).json({
        error: { message: 'Journal entry not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: existingJournalEntry.companyId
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
        error: { message: 'Insufficient permissions to delete journal entries' }
      });
    }

    // Delete journal entry (cascade will delete lines)
    await prisma.journalEntry.delete({
      where: { id: entryId }
    });

    res.json({
      message: 'Journal entry deleted successfully'
    });
  } catch (error) {
    console.error('Delete journal entry error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Helper function to generate journal entry number
async function generateJournalEntryNumber(companyId: string): Promise<string> {
  const currentYear = new Date().getFullYear();
  
  // Get the highest entry number for this company and year
  const lastEntry = await prisma.journalEntry.findFirst({
    where: {
      companyId,
      entryNumber: {
        startsWith: `JE-${currentYear}-`
      }
    },
    orderBy: {
      entryNumber: 'desc'
    }
  });

  let sequence = 1;
  if (lastEntry) {
    const lastSequence = parseInt(lastEntry.entryNumber.split('-')[2]);
    sequence = lastSequence + 1;
  }

  return `JE-${currentYear}-${sequence.toString().padStart(4, '0')}`;
}

export default router;