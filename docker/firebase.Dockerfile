# syntax=docker/dockerfile:1
# Firebase backend for local runs: Cloud Functions + Firestore + Emulator UI.
# Project "demo-jansuno" → fully offline, no Firebase account or credentials.
FROM node:22-trixie-slim
ENV CI=true FIREBASE_CLI_DISABLE_UPDATE_CHECK=true
RUN apt-get update \
  && apt-get install -y --no-install-recommends openjdk-21-jre-headless curl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN npm install -g firebase-tools@15.37.0 \
  && firebase setup:emulators:firestore \
  && firebase setup:emulators:ui

WORKDIR /app
COPY functions/package.json functions/package-lock.json functions/
RUN cd functions && npm ci
COPY firebase.json .firebaserc firestore.rules firestore.indexes.json ./
COPY functions/tsconfig.json functions/
COPY functions/src functions/src
RUN cd functions && npm run build

COPY docker/firebase-entrypoint.sh /usr/local/bin/firebase-entrypoint
RUN chmod +x /usr/local/bin/firebase-entrypoint
EXPOSE 4000 4400 4500 5001 8080 9099
CMD ["firebase-entrypoint"]
