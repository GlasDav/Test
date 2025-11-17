import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = express.Router();
const prisma = new PrismaClient();

// Get all customers for a company
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId, page = '1', limit = '50', search } = req.query;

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
      companyId: companyId as string,
      isActive: true
    };

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { email: { contains: search as string, mode: 'insensitive' } }
      ];
    }

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip,
        take,
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: {
              invoices: true
            }
          }
        }
      }),
      prisma.customer.count({ where })
    ]);

    res.json({
      customers,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get customers error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get customer by ID
router.get('/:customerId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { customerId } = req.params;

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        company: true,
        invoices: {
          orderBy: { issueDate: 'desc' },
          take: 10,
          include: {
            _count: {
              select: {
                payments: true
              }
            }
          }
        },
        _count: {
          select: {
            invoices: true
          }
        }
      }
    });

    if (!customer) {
      return res.status(404).json({
        error: { message: 'Customer not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: customer.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    res.json(customer);
  } catch (error) {
    console.error('Get customer error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Create new customer
router.post('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { companyId, name, email, phone, taxId, address } = req.body;

    if (!companyId || !name) {
      return res.status(400).json({
        error: { message: 'Company ID and name are required' }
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

    const customer = await prisma.customer.create({
      data: {
        companyId,
        name,
        email,
        phone,
        taxId,
        address
      }
    });

    res.status(201).json({
      message: 'Customer created successfully',
      customer
    });
  } catch (error) {
    console.error('Create customer error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Update customer
router.put('/:customerId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { customerId } = req.params;
    const { name, email, phone, taxId, address, isActive } = req.body;

    // Get the customer to verify company ownership
    const existingCustomer = await prisma.customer.findUnique({
      where: { id: customerId }
    });

    if (!existingCustomer) {
      return res.status(404).json({
        error: { message: 'Customer not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: existingCustomer.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    const updatedCustomer = await prisma.customer.update({
      where: { id: customerId },
      data: {
        ...(name && { name }),
        ...(email !== undefined && { email }),
        ...(phone !== undefined && { phone }),
        ...(taxId !== undefined && { taxId }),
        ...(address !== undefined && { address }),
        ...(isActive !== undefined && { isActive })
      }
    });

    res.json({
      message: 'Customer updated successfully',
      customer: updatedCustomer
    });
  } catch (error) {
    console.error('Update customer error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Delete customer (soft delete)
router.delete('/:customerId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { customerId } = req.params;

    // Get the customer to verify company ownership
    const existingCustomer = await prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        _count: {
          select: {
            invoices: true
          }
        }
      }
    });

    if (!existingCustomer) {
      return res.status(404).json({
        error: { message: 'Customer not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: existingCustomer.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    // Check if customer has any invoices
    if (existingCustomer._count.invoices > 0) {
      return res.status(400).json({
        error: { message: 'Cannot delete customer with existing invoices' }
      });
    }

    // Soft delete by setting isActive to false
    await prisma.customer.update({
      where: { id: customerId },
      data: { isActive: false }
    });

    res.json({
      message: 'Customer deleted successfully'
    });
  } catch (error) {
    console.error('Delete customer error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get customer statement
router.get('/:customerId/statement', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { customerId } = req.params;
    const { startDate, endDate } = req.query;

    // Get the customer to verify company ownership
    const customer = await prisma.customer.findUnique({
      where: { id: customerId }
    });

    if (!customer) {
      return res.status(404).json({
        error: { message: 'Customer not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: customer.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    const where: any = {
      customerId,
      status: { not: 'DRAFT' }
    };

    if (startDate || endDate) {
      where.issueDate = {};
      if (startDate) where.issueDate.gte = new Date(startDate as string);
      if (endDate) where.issueDate.lte = new Date(endDate as string);
    }

    const invoices = await prisma.invoice.findMany({
      where,
      orderBy: { issueDate: 'desc' },
      include: {
        payments: {
          orderBy: { paymentDate: 'desc' }
        }
      }
    });

    // Calculate totals
    let totalInvoiced = 0;
    let totalPaid = 0;
    let totalOutstanding = 0;

    invoices.forEach(invoice => {
      totalInvoiced += Number(invoice.totalAmount);
      const invoicePaid = invoice.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      totalPaid += invoicePaid;
      totalOutstanding += (Number(invoice.totalAmount) - invoicePaid);
    });

    res.json({
      customer,
      period: {
        startDate: startDate || null,
        endDate: endDate || null
      },
      summary: {
        totalInvoiced,
        totalPaid,
        totalOutstanding
      },
      invoices
    });
  } catch (error) {
    console.error('Get customer statement error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

export default router;