import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();
const prisma = new PrismaClient();

// Get all invoices for a company
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId, page = '1', limit = '50', status, customerId, search } = req.query;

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

    if (customerId) {
      where.customerId = customerId;
    }

    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search as string, mode: 'insensitive' } },
        { customer: { name: { contains: search as string, mode: 'insensitive' } } }
      ];
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        skip,
        take,
        orderBy: { issueDate: 'desc' },
        include: {
          customer: {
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
      prisma.invoice.count({ where })
    ]);

    res.json({
      invoices,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get invoices error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get invoice by ID
router.get('/:invoiceId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { invoiceId } = req.params;

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        company: true,
        customer: true,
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

    if (!invoice) {
      return res.status(404).json({
        error: { message: 'Invoice not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: invoice.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    res.json(invoice);
  } catch (error) {
    console.error('Get invoice error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Create new invoice
router.post('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const {
      companyId,
      customerId,
      issueDate,
      dueDate,
      currency,
      notes,
      terms,
      lineItems
    } = req.body;

    if (!companyId || !customerId || !issueDate || !lineItems || !Array.isArray(lineItems) || lineItems.length === 0) {
      return res.status(400).json({
        error: { message: 'Company ID, customer ID, issue date, and line items are required' }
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

    // Generate invoice number
    const invoiceNumber = await generateInvoiceNumber(companyId);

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

    const invoice = await prisma.invoice.create({
      data: {
        companyId,
        customerId,
        invoiceNumber,
        issueDate: new Date(issueDate),
        dueDate: dueDate ? new Date(dueDate) : new Date(issueDate),
        currency: currency || 'USD',
        subtotal,
        taxAmount,
        totalAmount,
        notes,
        terms,
        createdById: req.user!.id,
        lineItems: {
          create: validatedLineItems
        }
      },
      include: {
        customer: true,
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
      message: 'Invoice created successfully',
      invoice
    });
  } catch (error: any) {
    console.error('Create invoice error:', error);
    res.status(500).json({
      error: { message: error.message || 'Internal server error' }
    });
  }
});

// Update invoice
router.put('/:invoiceId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { invoiceId } = req.params;
    const {
      customerId,
      issueDate,
      dueDate,
      status,
      currency,
      notes,
      terms,
      lineItems
    } = req.body;

    // Get the invoice to verify company ownership
    const existingInvoice = await prisma.invoice.findUnique({
      where: { id: invoiceId }
    });

    if (!existingInvoice) {
      return res.status(404).json({
        error: { message: 'Invoice not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: existingInvoice.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    // Don't allow updates to paid invoices
    if (existingInvoice.status === 'PAID') {
      return res.status(400).json({
        error: { message: 'Cannot update paid invoices' }
      });
    }

    let updateData: any = {
      ...(customerId && { customerId }),
      ...(issueDate && { issueDate: new Date(issueDate) }),
      ...(dueDate && { dueDate: new Date(dueDate) }),
      ...(status && { status }),
      ...(currency && { currency }),
      ...(notes !== undefined && { notes }),
      ...(terms !== undefined && { terms })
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
      await prisma.invoiceLineItem.deleteMany({
        where: { invoiceId }
      });

      await prisma.invoiceLineItem.createMany({
        data: validatedLineItems.map(item => ({
          ...item,
          invoiceId
        }))
      });
    }

    const updatedInvoice = await prisma.invoice.update({
      where: { id: invoiceId },
      data: updateData,
      include: {
        customer: true,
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
      message: 'Invoice updated successfully',
      invoice: updatedInvoice
    });
  } catch (error: any) {
    console.error('Update invoice error:', error);
    res.status(500).json({
      error: { message: error.message || 'Internal server error' }
    });
  }
});

// Delete invoice (soft delete)
router.delete('/:invoiceId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { invoiceId } = req.params;

    // Get the invoice to verify company ownership
    const existingInvoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        _count: {
          select: {
            payments: true
          }
        }
      }
    });

    if (!existingInvoice) {
      return res.status(404).json({
        error: { message: 'Invoice not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: existingInvoice.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    // Don't allow deletion of invoices with payments
    if (existingInvoice._count.payments > 0) {
      return res.status(400).json({
        error: { message: 'Cannot delete invoice with existing payments' }
      });
    }

    // Soft delete by setting status to CANCELLED
    await prisma.invoice.update({
      where: { id: invoiceId },
      data: { status: 'CANCELLED' }
    });

    res.json({
      message: 'Invoice cancelled successfully'
    });
  } catch (error) {
    console.error('Delete invoice error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Add payment to invoice
router.post('/:invoiceId/payments', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { invoiceId } = req.params;
    const { amount, paymentDate, method, reference, notes } = req.body;

    if (!amount || !paymentDate || !method) {
      return res.status(400).json({
        error: { message: 'Amount, payment date, and payment method are required' }
      });
    }

    // Get the invoice to verify company ownership
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        payments: true
      }
    });

    if (!invoice) {
      return res.status(404).json({
        error: { message: 'Invoice not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: invoice.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    // Calculate total paid so far
    const totalPaid = invoice.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
    const newTotalPaid = totalPaid + Number(amount);

    if (newTotalPaid > Number(invoice.totalAmount)) {
      return res.status(400).json({
        error: { message: 'Payment amount exceeds invoice total' }
      });
    }

    // Create payment
    const payment = await prisma.invoicePayment.create({
      data: {
        invoiceId,
        amount,
        paymentDate: new Date(paymentDate),
        method,
        reference,
        notes
      }
    });

    // Update invoice status and paid amount
    let newStatus = invoice.status;
    if (newTotalPaid >= Number(invoice.totalAmount)) {
      newStatus = 'PAID';
    } else if (newTotalPaid > 0) {
      newStatus = 'PARTIALLY_PAID';
    }

    await prisma.invoice.update({
      where: { id: invoiceId },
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

// Helper function to generate invoice number
async function generateInvoiceNumber(companyId: string): Promise<string> {
  const currentYear = new Date().getFullYear();
  
  // Get the highest invoice number for this company and year
  const lastInvoice = await prisma.invoice.findFirst({
    where: {
      companyId,
      invoiceNumber: {
        startsWith: `INV-${currentYear}-`
      }
    },
    orderBy: {
      invoiceNumber: 'desc'
    }
  });

  let sequence = 1;
  if (lastInvoice) {
    const lastSequence = parseInt(lastInvoice.invoiceNumber.split('-')[2]);
    sequence = lastSequence + 1;
  }

  return `INV-${currentYear}-${sequence.toString().padStart(4, '0')}`;
}

export default router;