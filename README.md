# HR Platform Backend API

Backend service for HR Mobile App and People Harmony Web App.
Built with Node.js, Express, TypeScript, and Prisma (PostgreSQL).

## Prerequisites

- Node.js (v18+)
- PostgreSQL Database

## Setup

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Environment**
   - Rename `env` to `.env` (already created)
   - Update `DATABASE_URL` in `.env` with your PostgreSQL connection string:
     ```
     DATABASE_URL="postgresql://username:password@localhost:5432/hr_platform?schema=public"
     ```

3. **Database Migration**
   ```bash
   npx prisma db push
   ```

4. **Seed Initial Data**
   Creates default Admin and Employee users.
   ```bash
   npm run seed
   ```
   - **Admin**: `admin@company.com` / `password123`
   - **Employee**: `john.doe@company.com` / `password123`

5. **Start Server**
   ```bash
   npm run dev
   ```
   Server runs on `http://localhost:5000`.

## API Endpoints

### Auth
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user profile

### Attendance
- `POST /api/attendance/clock-in` - Clock In
- `POST /api/attendance/clock-out` - Clock Out
- `GET /api/attendance/history` - Get attendance history

### Leaves
- `POST /api/leaves` - Submit leave request
- `GET /api/leaves/my` - Get my leave history
- `GET /api/leaves` - Get all leaves (HR)
- `PUT /api/leaves/:id/status` - Approve/Reject leave (HR)

### OT
- `POST /api/ot` - Submit OT request
- `GET /api/ot` - Get all OT (HR)

### Payroll
- `GET /api/payroll/my` - Get my payrolls
- `POST /api/payroll/upload` - Upload payroll PDF (HR)
