FROM node:24-alpine
RUN apk add --no-cache python3 openssl
COPY --from=retrieval prepare.py /python-ai/prepare.py
RUN python3 -I -m py_compile /python-ai/prepare.py
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build
EXPOSE 4100
CMD ["node", "scripts/serve.cjs"]
