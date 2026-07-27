FROM node:20-alpine
# Use a completely unique directory to avoid any volume conflicts
WORKDIR /panel_app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
# Verify the files are there during build
RUN ls -la /panel_app
EXPOSE 3000
# Run using the unique path
CMD ["node", "/panel_app/index.js"]
