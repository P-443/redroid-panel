# Use an official Node.js runtime as a parent image
FROM node:20-alpine

# Set a new working directory to bypass any potential volume conflicts with /app
WORKDIR /usr/src/app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install application dependencies
RUN npm install --omit=dev

# Copy all project files explicitly
COPY index.js .
COPY public ./public

# Verify files exist in the new path
RUN ls -la /usr/src/app

# Expose the port the app runs on
EXPOSE 3000

# Define the command to run the application using absolute path for safety
CMD [ "node", "/usr/src/app/index.js" ]
