# Node.js backend Dockerfile
FROM node:20-alpine

WORKDIR /app

# Install dependencies for Prisma and Node
RUN apk add --no-cache openssl

COPY package*.json ./
RUN npm install

# Copy all files
COPY . .

# Generate Prisma Client
RUN npx prisma generate

EXPOSE 5000

# The command is handled by docker-compose.yml (migrate and seed)
CMD ["node", "src/server.js"]
