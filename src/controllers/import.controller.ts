import { Request, Response } from 'express';
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import * as XLSX from 'xlsx';

const prisma = new PrismaClient();

export const importEmployees = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet) as any[];

    const createdUsers = [];
    const errors = [];

    for (const row of data) {
      try {
        // Basic validation
        if (!row.email || !row.employeeId || !row.firstName || !row.lastName) {
          errors.push({ row, error: 'Missing required fields' });
          continue;
        }

        // Check if user exists
        const existingUser = await prisma.user.findFirst({
          where: {
            OR: [
              { email: row.email },
              { employeeId: row.employeeId }
            ]
          }
        });

        if (existingUser) {
          errors.push({ row, error: 'User already exists (email or employeeId)' });
          continue;
        }

        // Default password if not provided
        const password = row.password ? String(row.password) : 'password123';
        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await prisma.user.create({
          data: {
            employeeId: String(row.employeeId),
            email: row.email,
            password: hashedPassword,
            firstName: row.firstName,
            lastName: row.lastName,
            firstNameTh: row.firstNameTh || null,
            lastNameTh: row.lastNameTh || null,
            role: row.role ? (row.role.toUpperCase() as Role) : Role.EMPLOYEE,
            department: row.department || null,
            position: row.position || null,
            phone: row.phone ? String(row.phone) : null,
            baseSalary: row.baseSalary ? parseFloat(row.baseSalary) : 0,
            startDate: row.startDate ? new Date(row.startDate) : new Date(),
          }
        });

        createdUsers.push(newUser);
      } catch (err: any) {
        console.error('Error importing row:', row, err);
        errors.push({ row, error: err.message });
      }
    }

    res.json({
      message: 'Import process completed',
      totalProcessed: data.length,
      successCount: createdUsers.length,
      failureCount: errors.length,
      errors: errors.length > 0 ? errors : undefined
    });

  } catch (error) {
    console.error('Import error:', error);
    res.status(500).json({ message: 'Internal server error during import' });
  }
};
