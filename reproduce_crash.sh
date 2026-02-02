#!/bin/bash

BASE_URL="http://localhost:5001/api"
EMAIL="admin@takohr.com"
PASSWORD="password123"

# Login
echo "Logging in..."
LOGIN_RES=$(curl -s -X POST "$BASE_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")

TOKEN=$(echo $LOGIN_RES | grep -o '"token":"[^"]*' | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
  echo "Login failed"
  echo $LOGIN_RES
  exit 1
fi

echo "Login successful. Token: ${TOKEN:0:10}..."

# Hit endpoints
ENDPOINTS=(
  "/auth/me"
  "/users"
  "/positions"
  "/departments"
  "/leaves/all"
  "/attendance"
  "/appointments/all"
  "/news"
)

for EP in "${ENDPOINTS[@]}"; do
  echo "Requesting $EP..."
  curl -s -H "Authorization: Bearer $TOKEN" "$BASE_URL$EP" > /dev/null
  echo "Done $EP"
  sleep 1
done

echo "All requests finished."
