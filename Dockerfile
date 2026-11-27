# syntax=docker/dockerfile:1

FROM node:20-alpine

# openssl จำเป็นสำหรับ Prisma engine
RUN apk add --no-cache openssl

WORKDIR /app

# ติดตั้ง dependency ก่อน เพื่อใช้ cache ของ layer
COPY package*.json ./
RUN npm ci

COPY . .

# tsc ไม่ copy ไฟล์ที่ไม่ใช่ .ts (ฟอนต์ไทยของสลิป) จึง copy เองหลัง build
RUN npx prisma generate && npm run build && cp -r src/assets dist/assets

ENV NODE_ENV=production
EXPOSE 5001

# migrate ให้อัตโนมัติก่อนเริ่ม server
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
