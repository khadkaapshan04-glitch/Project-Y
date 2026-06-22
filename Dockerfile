# Base image
FROM node:20-slim

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY . .

# Build the frontend
RUN npm run build

# Expose ports
EXPOSE 3001

# Start the backend server (which serves the frontend)
CMD ["npm", "start"]
