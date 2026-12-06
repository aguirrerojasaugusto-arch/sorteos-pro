FROM node:20-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
ENV PORT=8080
ENV DB_PATH=/data/sorteos.db
EXPOSE 8080
CMD ["node", "src/app.js"]