# CLAUDE.md

@AGENTS.md

The full rules, stack, layout and conventions are in `AGENTS.md`, imported above. Keep that file as the single source of truth and don't duplicate rules here.

## Claude-specific notes

- **Deadline mode:** the submission closes 30 Nov 2026, 11:59 pm IST. Prefer the simplest thing that works. Follow `TASKS.md` in order and tick items off as you go.
- **Protect the Docker path:** after any change to dependencies, `next.config.ts`, `Dockerfile` or `docker-compose.yml`, run `docker compose up --build` and `curl -sf localhost:3000/api/health` before moving on.
- **Never require a key:** if you add an LLM call, wire the no-key fallback in the same change.
- **LLM provider:** OpenAI only, model `gpt-6-luna` only (hard-coded in `lib/llm/index.ts`). Don't add other providers or models.
- Ask before adding a new service to `docker-compose.yml`. It must stay one command and one port.
