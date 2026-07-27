# Use an official Node.js runtime as a parent image
FROM node:20-alpine

# Install curl for healthcheck
RUN apk add --no-cache curl

# Set the working directory in the container
WORKDIR /app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install application dependencies
RUN npm install --omit=dev

# Copy server.js and the public directory explicitly
COPY server.js ./
COPY public/ ./public/

# Expose the port the app runs on
EXPOSE 3000

# Basic healthcheck
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

# Define the command to run the application
CMD [ "node", "server.js" ]
