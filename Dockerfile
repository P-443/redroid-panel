# Use an official Node.js runtime as a parent image
FROM node:20-alpine

# Set the working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install --omit=dev

# Copy all files
COPY . .

# Expose port
EXPOSE 3000

# Start application
CMD [ "node", "index.js" ]
