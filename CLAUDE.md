# CLAUDE.md

@AGENTS.md

The full rules, stack, layout and conventions are in `AGENTS.md`, imported above. Keep that file as the single source of truth and don't duplicate rules here.

## Claude-specific notes

- **Deadline mode:** the submission closes 30 Nov 2026, 11:59 pm IST. Prefer the simplest thing that works. Follow `TASKS.md` in order and tick items off as you go.
- **Protect the Docker path:** after any change to dependencies, `firebase.json`, `docker/`, `client/Dockerfile` or `docker-compose.yml`, run `docker compose up --build` and `curl -sf localhost:3000/api/health` (expect `backend: "firebase"`) before moving on.
- **Never require a key:** if you add an LLM call, wire the no-key fallback in the same change.
- **LLM provider:** OpenAI only, via `@langchain/openai` in `functions/src/llm.ts`. Default model `gpt-6-luna` (`OPENAI_MODEL`). Don't add other providers.
- Ask before adding a new service to `docker-compose.yml`. It must stay one command, and the app must stay on port 3000.
