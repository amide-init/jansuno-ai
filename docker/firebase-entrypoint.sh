#!/bin/sh
# Starts the Firebase Emulator Suite. OPENAI_API_KEY is optional:
# without it the LangGraph agent runs in basic (rule-based) mode.
set -e
cd /app

: > functions/.env.local
[ -n "$OPENAI_API_KEY" ] && printf 'OPENAI_API_KEY=%s\n' "$OPENAI_API_KEY" >> functions/.env.local
[ -n "$OPENAI_MODEL" ] && printf 'OPENAI_MODEL=%s\n' "$OPENAI_MODEL" >> functions/.env.local
[ -n "$SESSION_SECRET" ] && printf 'SESSION_SECRET=%s\n' "$SESSION_SECRET" >> functions/.env.local

IMPORT=""
EXPORT_DIR=/data/export
if [ -f "$EXPORT_DIR/firebase-export-metadata.json" ]; then IMPORT="--import $EXPORT_DIR"; fi

exec firebase emulators:start --project demo-jansuno --only functions,firestore,auth,ui $IMPORT --export-on-exit "$EXPORT_DIR"
