FROM node:26-alpine AS builder

WORKDIR ./app

COPY package.json package-lock-json

RUN npm install

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev"]

FROM nginx:alphine

COPY --from=builder /app/dist/ /usr/nginx/html/

EXPOSE 80