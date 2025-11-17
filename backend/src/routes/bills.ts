import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = express.Router();
const prisma = new PrismaClient();

// Get all bills for a company
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId, page = '1', limit = '50', status, vendorId, search } = req.query;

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

    if (status) {
      where.status = status;
    }

    if (vendorId) {
      where.vendorId = vendorId;
    }

    if (search) {
      where.OR = [
        { billNumber: { contains: search as string, mode: 'insensitive' } },
        { vendor: { name: { contains: search as string, mode: 'insensitive' } } }
      ];
    }

    const [bills, total] = await Promise.all([
      prisma.bill.findMany({
        where,
        skip,
        take,
        orderBy: { issueDate: 'desc' },
        include: {
          vendor: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          _count: {
            select: {
              payments: true
            }
          }
        }
      }),
      prisma.bill.count({ where })
    ]);

    res.json({
      bills,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get bills error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get bill by ID
router.get('/:billId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { billId } = req.params;

    const bill = await prisma.bill.findUnique({
      where: { id: billId },
      include: {
        company: true,
        vendor: true,
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        },
        lineItems: {
          include: {
            account: {
              select: {
                id: true,
                name: true,
                code: true
              }
            }
          }
        },
        payments: {
          orderBy: { paymentDate: 'desc' }
        }
      }
    });

    if (!bill) {
      return res.status(404).json({
        error: { message: 'Bill not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: bill.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    res.json(bill);
  } catch (error) {
    console.error('Get bill error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Create new bill
router.post('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const {
      companyId,
      vendorId,
      issueDate,
      dueDate,
      currency,
      notes,
      lineItems
    } = req.body;

    if (!companyId || !vendorId || !issueDate || !lineItems || !Array.isArray(lineItems) || lineItems.length === 0) {
      return res.status(400).json({
        error: { message: 'Company ID, vendor ID, issue date, and line items are required' }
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

    // Generate bill number
    const billNumber = await generateBillNumber(companyId);

    // Calculate totals
    let subtotal = 0;
    let taxAmount = 0;

    const validatedLineItems = lineItems.map((item: any) => {
      if (!item.accountId || !item.description || !item.quantity || !item.unitPrice) {
        throw new Error('Each line item must have accountId, description, quantity, and unitPrice');
      }

      const amount = Number(item.quantity) * Number(item.unitPrice);
      const itemTaxAmount = amount * (Number(item.taxRate || 0) / 100);
      
      subtotal += amount;
      taxAmount += itemTaxAmount;

      return {
        accountId: item.accountId,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxRate: item.taxRate || 0,
        amount
      };
    });

    const totalAmount = subtotal + taxAmount;

    const bill = await prisma.bill.create({
      data: {
        companyId,
        vendorId,
        billNumber,
        issueDate: new Date(issueDate),
        dueDate: dueDate ? new Date(dueDate) : new Date(issueDate),
        currency: currency || 'USD',
        subtotal,
        taxAmount,
        totalAmount,
        notes,
        createdById: req.user!.id,
        lineItems: {
          create: validatedLineItems
        }
      },
      include: {
        vendor: true,
        lineItems: {
          include: {
            account: {
              select: {
                id: true,
                name: true,
                code: true
              }
            }
          }
        }
      }
    });

    res.status(201).json({
      message: 'Bill created successfully',
      bill
    });
  } catch (error: any) {
    console.error('Create bill error:', error);
    res.status(500).json({
      error: { message: error.message || 'Internal server error' }
    });
  }
});

// Update bill
router.put('/:billId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { billId } = req.params;
    const {
      vendorId,
      issueDate,
      dueDate,
      status,
      currency,
      notes,
      lineItems
    } = req.body;

    // Get the bill to verify company ownership
    const existingBill = await prisma.bill.findUnique({
      where: { id: billId }
    });

    if (!existingBill) {
      return res.status(404).json({
        error: { message: 'Bill not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: existingBill.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    // Don't allow updates to paid bills
    if (existingBill.status === 'PAID') {
      return res.status(400).json({
        error: { message: 'Cannot update paid bills' }
      });
    }

    let updateData: any = {
      ...(vendorId && { vendorId }),
      ...(issueDate && { issueDate: new Date(issueDate) }),
      ...(dueDate && { dueDate: new Date(dueDate) }),
      ...(status && { status }),
      ...(currency && { currency }),
      ...(notes !== undefined && { notes })
    };

    // If line items are provided, recalculate totals
    if (lineItems && Array.isArray(lineItems)) {
      let subtotal = 0;
      let taxAmount = 0;

      const validatedLineItems = lineItems.map((item: any) => {
        if (!item.accountId || !item.description || !item.quantity || !item.unitPrice) {
          throw new Error('Each line item must have accountId, description, quantity, and unitPrice');
        }

        const amount = Number(item.quantity) * Number(item.unitPrice);
        const itemTaxAmount = amount * (Number(item.taxRate || 0) / 100);
        
        subtotal += amount;
        taxAmount += itemTaxAmount;

        return {
          accountId: item.accountId,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          taxRate: item.taxRate || 0,
          amount
        };
      });

      updateData.subtotal = subtotal;
      updateData.taxAmount = taxAmount;
      updateData.totalAmount = subtotal + taxAmount;

      // Update line items
      await prisma.billLineItem.deleteMany({
        where: { billId }
      });

      await prisma.billLineItem.createMany({
        data: validatedLineItems.map(item => ({
          ...item,
          billId
        }))
      });
    }

    const updatedBill = await prisma.bill.update({
      where: { id: billId },
      data: updateData,
      include: {
        vendor: true,
        lineItems: {
          include: {
            account: {
              select: {
                id: true,
                name: true,
                code: true
              }
            }
          }
        }
      }
    });

    res.json({
      message: 'Bill updated successfully',
      bill: updatedBill
    });
  } catch (error: any) {
    console.error('Update bill error:', error);
    res.status(500).json({
      error: { message: error.message || 'Internal server error' }
    });
  }
});

// Delete bill (soft delete)
router.delete('/:billId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { billId } = req.params;

    // Get the bill to verify company ownership
    const existingBill = await prisma.bill.findUnique({
      where: { id: billId },
      include: {
        _count: {
          select: {
            payments: true
          }
        }
      }
    });

    if (!existingBill) {
      return res.status(404).json({
        error: { message: 'Bill not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: existingBill.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    // Don't allow deletion of bills with payments
    if (existingBill._count.payments > 0) {
      return res.status(400).json({
        error: { message: 'Cannot delete bill with existing payments' }
      });
    }

    // Soft delete by setting status to CANCELLED
    await prisma.bill.update({
      where: { id: billId },
      data: { status: 'CANCELLED' }
    });

    res.json({
      message: 'Bill cancelled successfully'
    });
  } catch (error) {
    console.error('Delete bill error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Add payment to bill
router.post('/:billId/payments', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { billId } = req.params;
    const { amount, paymentDate, method, reference, notes } = req.body;

    if (!amount || !paymentDate || !method) {
      return res.status(400).json({
        error: { message: 'Amount, payment date, and payment method are required' }
      });
    }

    // Get the bill to verify company ownership
    const bill = await prisma.bill.findUnique({
      where: { id: billId },
      include: {
        payments: true
      }
    });

    if (!bill) {
      return res.status(404).json({
        error: { message: 'Bill not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: bill.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    // Calculate total paid so far
    const totalPaid = bill.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
    const newTotalPaid = totalPaid + Number(amount);

    if (newTotalPaid > Number(bill.totalAmount)) {
      return res.status(400).json({
        error: { message: 'Payment amount exceeds bill total' }
      });
    }

    // Create payment
    const payment = await prisma.billPayment.create({
      data: {
        billId,
        amount,
        paymentDate: new Date(paymentDate),
        method,
        reference,
        notes
      }
    });

    // Update bill status and paid amount
    let newStatus = bill.status;
    if (newTotalPaid >= Number(bill.totalAmount)) {
      newStatus = 'PAID';
    } else if (newTotalPaid > 0) {
      newStatus = 'PARTIALLY_PAID';
    }

    await prisma.bill.update({
      where: { id: billId },
      data: {
        paidAmount: newTotalPaid,
        status: newStatus
      }
    });

    res.status(201).json({
      message: 'Payment added successfully',
      payment
    });
  } catch (error) {
    console.error('Add payment error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Helper function to generate bill number
async function generateBillNumber(companyId: string): Promise<string> {
  const currentYear = new Date().getFullYear();
  
  // Get the highest bill number for this company and year
  const lastBill = await prisma.bill.findFirst({
    where: {
      companyId,
      billNumber: {
        startsWith: `BILL-${currentYear}-`
      }
    },
    orderBy: {
      billNumber: 'desc'
    }
  });

  let sequence = 1;
  if (lastBill) {
    const lastSequence = parseInt(lastBill.billNumber.split('-')[2]);
    sequence = lastSequence + 1;
  }

  return `BILL-${currentYear}-${sequence.toString().padStart(4, '0')}`;
}

export default router;