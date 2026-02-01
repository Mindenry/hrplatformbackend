# Production Setup Guide

## 1. Environment Variables

สร้างไฟล์ `.env` จาก `.env.example` และตั้งค่าตามนี้:

```bash
cp .env.example .env
```

### Required Variables

- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Secret key สำหรับ JWT (ใช้ `openssl rand -base64 32` เพื่อสร้าง)
- `NODE_ENV` - ตั้งเป็น `production`

### Optional Variables

- `CORS_ORIGIN` - Comma-separated list of allowed origins
- `RATE_LIMIT_WINDOW_MS` - Rate limit window (default: 900000 = 15 minutes)
- `RATE_LIMIT_MAX_REQUESTS` - Max requests per window (default: 100)
- `LOG_LEVEL` - Logging level (default: info)
- `BACKUP_DIR` - Backup directory (default: ./backups)
- `BACKUP_RETENTION_DAYS` - Days to keep backups (default: 30)

## 2. Error Logging

ระบบใช้ Winston สำหรับ logging โดยอัตโนมัติ:

- Logs จะถูกบันทึกใน `./logs/` directory
- `error.log` - Errors only
- `combined.log` - All logs
- `exceptions.log` - Unhandled exceptions
- `rejections.log` - Unhandled promise rejections

### Log Rotation

Logs จะ rotate อัตโนมัติเมื่อไฟล์ใหญ่กว่า 5MB และเก็บไว้ 5 ไฟล์

## 3. Rate Limiting

ระบบมี rate limiting 3 ระดับ:

1. **General API** - 100 requests per 15 minutes
2. **Authentication** - 5 requests per 15 minutes (login, password reset)
3. **File Upload** - 20 uploads per hour

สามารถปรับแต่งได้ผ่าน environment variables

## 4. Backup

### Database Backup

**Linux/Mac:**
```bash
chmod +x scripts/backup-database.sh
./scripts/backup-database.sh
```

**Windows:**
```powershell
.\scripts\backup-database.ps1
```

### File Upload Backup

**Linux/Mac:**
```bash
chmod +x scripts/backup-files.sh
./scripts/backup-files.sh
```

**Windows:**
```powershell
.\scripts\backup-files.ps1
```

### Complete Backup (Database + Files)

**Linux/Mac:**
```bash
chmod +x scripts/backup-all.sh
./scripts/backup-all.sh
```

**Windows:**
```powershell
.\scripts\backup-all.ps1
```

### Automated Backups (Cron/Scheduled Tasks)

**Linux/Mac (Cron):**
```bash
# Edit crontab
crontab -e

# Add daily backup at 2 AM
0 2 * * * cd /path/to/hr-platform-backend && ./scripts/backup-all.sh
```

**Windows (Task Scheduler):**
1. Open Task Scheduler
2. Create Basic Task
3. Set trigger (daily at 2 AM)
4. Action: Start a program
5. Program: `powershell.exe`
6. Arguments: `-File "C:\path\to\hr-platform-backend\scripts\backup-all.ps1"`

## 5. Monitoring

### Health Check Endpoints

- `GET /health` - Basic health check
- `GET /health/detailed` - Detailed health check (includes database, memory, CPU, requests)

### Monitoring Service

ระบบจะ log metrics ทุก 5 นาทีใน production mode (ถ้า `ENABLE_MONITORING=true`)

Metrics ที่ track:
- Uptime
- Memory usage (heap, RSS, external)
- CPU usage
- Request count
- Error count

## 6. Testing

### Run Tests

```bash
npm test
```

### Run Tests with Coverage

```bash
npm run test:coverage
```

### Watch Mode

```bash
npm run test:watch
```

### Test Structure

- Unit tests: `src/__tests__/*.test.ts`
- Integration tests: `src/__tests__/integration/*.test.ts`
- E2E tests: `src/__tests__/e2e/*.test.ts`

## 7. Security Checklist

- [ ] ตั้งค่า `JWT_SECRET` ที่แข็งแกร่ง
- [ ] ตั้งค่า `NODE_ENV=production`
- [ ] ตั้งค่า `CORS_ORIGIN` ให้เฉพาะ domains ที่ต้องการ
- [ ] ตรวจสอบ database permissions
- [ ] ตั้งค่า firewall rules
- [ ] ใช้ HTTPS ใน production
- [ ] ตั้งค่า secure cookies (ถ้าใช้)
- [ ] Review rate limiting settings
- [ ] ตั้งค่า backup automation
- [ ] Monitor logs regularly

## 8. Deployment

### Build

```bash
npm run build
```

### Start Production Server

```bash
npm start
```

### Using PM2 (Recommended)

```bash
npm install -g pm2
pm2 start dist/server.js --name hr-platform-api
pm2 save
pm2 startup
```

### Using Docker (Optional)

สร้าง `Dockerfile`:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 5001
CMD ["npm", "start"]
```

## 9. Troubleshooting

### Database Connection Issues

- ตรวจสอบ `DATABASE_URL` format
- ตรวจสอบ database server status
- ตรวจสอบ firewall rules

### Rate Limiting Issues

- ตรวจสอบ `RATE_LIMIT_*` environment variables
- ตรวจสอบ logs สำหรับ rate limit errors

### File Upload Issues

- ตรวจสอบ `UPLOAD_DIR` permissions
- ตรวจสอบ disk space
- ตรวจสอบ file size limits

### Logging Issues

- ตรวจสอบ `logs/` directory permissions
- ตรวจสอบ disk space
- ตรวจสอบ `LOG_LEVEL` setting

