import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = express.Router();
const prisma = new PrismaClient();

// Get all vendors for a company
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

    const [vendors, total] = await Promise.all([
      prisma.vendor.findMany({
        where,
        skip,
        take,
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: {
              bills: true
            }
          }
        }
      }),
      prisma.vendor.count({ where })
    ]);

    res.json({
      vendors,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get vendors error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get vendor by ID
router.get('/:vendorId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { vendorId } = req.params;

    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
      include: {
        company: true,
        bills: {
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
            bills: true
          }
        }
      }
    });

    if (!vendor) {
      return res.status(404).json({
        error: { message: 'Vendor not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: vendor.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    res.json(vendor);
  } catch (error) {
    console.error('Get vendor error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Create new vendor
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

    const vendor = await prisma.vendor.create({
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
      message: 'Vendor created successfully',
      vendor
    });
  } catch (error) {
    console.error('Create vendor error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Update vendor
router.put('/:vendorId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { vendorId } = req.params;
    const { name, email, phone, taxId, address, isActive } = req.body;

    // Get the vendor to verify company ownership
    const existingVendor = await prisma.vendor.findUnique({
      where: { id: vendorId }
    });

    if (!existingVendor) {
      return res.status(404).json({
        error: { message: 'Vendor not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: existingVendor.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    const updatedVendor = await prisma.vendor.update({
      where: { id: vendorId },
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
      message: 'Vendor updated successfully',
      vendor: updatedVendor
    });
  } catch (error) {
    console.error('Update vendor error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Delete vendor (soft delete)
router.delete('/:vendorId', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { vendorId } = req.params;

    // Get the vendor to verify company ownership
    const existingVendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
      include: {
        _count: {
          select: {
            bills: true
          }
        }
      }
    });

    if (!existingVendor) {
      return res.status(404).json({
        error: { message: 'Vendor not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: existingVendor.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    // Check if vendor has any bills
    if (existingVendor._count.bills > 0) {
      return res.status(400).json({
        error: { message: 'Cannot delete vendor with existing bills' }
      });
    }

    // Soft delete by setting isActive to false
    await prisma.vendor.update({
      where: { id: vendorId },
      data: { isActive: false }
    });

    res.json({
      message: 'Vendor deleted successfully'
    });
  } catch (error) {
    console.error('Delete vendor error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

// Get vendor statement
router.get('/:vendorId/statement', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { vendorId } = req.params;
    const { startDate, endDate } = req.query;

    // Get the vendor to verify company ownership
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId }
    });

    if (!vendor) {
      return res.status(404).json({
        error: { message: 'Vendor not found' }
      });
    }

    // Check if user has access to the company
    const companyUser = await prisma.companyUser.findUnique({
      where: {
        userId_companyId: {
          userId: req.user!.id,
          companyId: vendor.companyId
        }
      }
    });

    if (!companyUser) {
      return res.status(403).json({
        error: { message: 'Access to company denied' }
      });
    }

    const where: any = {
      vendorId,
      status: { not: 'DRAFT' }
    };

    if (startDate || endDate) {
      where.issueDate = {};
      if (startDate) where.issueDate.gte = new Date(startDate as string);
      if (endDate) where.issueDate.lte = new Date(endDate as string);
    }

    const bills = await prisma.bill.findMany({
      where,
      orderBy: { issueDate: 'desc' },
      include: {
        payments: {
          orderBy: { paymentDate: 'desc' }
        }
      }
    });

    // Calculate totals
    let totalBilled = 0;
    let totalPaid = 0;
    let totalOutstanding = 0;

    bills.forEach(bill => {
      totalBilled += Number(bill.totalAmount);
      const billPaid = bill.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      totalPaid += billPaid;
      totalOutstanding += (Number(bill.totalAmount) - billPaid);
    });

    res.json({
      vendor,
      period: {
        startDate: startDate || null,
        endDate: endDate || null
      },
      summary: {
        totalBilled,
        totalPaid,
        totalOutstanding
      },
      bills
    });
  } catch (error) {
    console.error('Get vendor statement error:', error);
    res.status(500).json({
      error: { message: 'Internal server error' }
    });
  }
});

export default router;