# Use an official Node.js runtime as a parent image
FROM node:20-alpine

# Set the working directory in the container
WORKDIR /app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install application dependencies
RUN npm install --omit=dev

# Copy all project files explicitly to the current WORKDIR (.)
COPY index.js .
COPY public ./public

# List files to verify they exist in the image during build (for debugging)
RUN ls -la /app

# Expose the port the app runs on
EXPOSE 3000

# Define the command to run the application
CMD [ "node", "index.js" ]
