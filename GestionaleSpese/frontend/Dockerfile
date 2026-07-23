# Build: esporta l'app come sito statico (React Native Web) tramite Expo.
FROM node:20-alpine AS build
WORKDIR /app

# L'URL dell'API è raggiungibile dal BROWSER dell'utente (non dalla rete
# Docker interna): deve puntare alla porta pubblicata dal servizio backend
# sull'host (es. http://localhost:8000/api), non al DNS interno "backend".
ARG EXPO_PUBLIC_API_URL=http://localhost:8000/api
ENV EXPO_PUBLIC_API_URL=${EXPO_PUBLIC_API_URL}

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx expo export --platform web --output-dir dist

# Serve: sito statico via nginx.
FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
