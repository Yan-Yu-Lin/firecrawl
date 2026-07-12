Firecrawl is a web scraper API. The directory you have access to is a monorepo:
 - `apps/api` has the actual API and worker code
 - `apps/js-sdk`, `apps/python-sdk`, and `apps/rust-sdk` are various SDKs

## Architecture: Firecrawl + fcrawl

```
┌─────────────────────────────────────────────────────────────┐
│  fcrawl CLI (client)                                        │
│  firecrawl-workspace/scripts/fcrawl/                        │
│  - User-facing command-line tool                            │
│  - Wraps firecrawl-py SDK                                   │
│  - Runs anywhere via `uv tool install`                      │
└─────────────────────┬───────────────────────────────────────┘
                      │ HTTP requests to localhost:3002
                      ▼
┌─────────────────────────────────────────────────────────────┐
│  Firecrawl API (server)                                     │
│  apps/api/ - runs via Docker                                │
│  - Receives scrape/crawl/map/search/extract requests        │
│  - Orchestrates workers, Playwright, Redis, PostgreSQL      │
│  - Returns markdown/HTML/links/structured data              │
└─────────────────────────────────────────────────────────────┘
```

**Firecrawl** = The self-hosted API server (this repo, run with `docker compose up`)
**fcrawl** = Personal CLI client that talks to Firecrawl API

## Personal Workspace (gitignored)

The `firecrawl-workspace/` directory contains personal tools and is excluded from upstream git operations.

### fcrawl CLI Tool

Location: `firecrawl-workspace/scripts/fcrawl/` (separate git repo)

A Python CLI built with Click + Rich that wraps the firecrawl-py SDK.

```bash
# Commands
fcrawl scrape <url>              # Get page as markdown
fcrawl search <query>            # Web search via SearXNG
fcrawl map <url>                 # Discover all URLs on site
fcrawl crawl <url> --limit 10    # Crawl multiple pages
fcrawl extract <url> --prompt    # AI-powered extraction
```

Default config points to `http://localhost:3002` (self-hosted Firecrawl).

See `firecrawl-workspace/scripts/fcrawl/CLAUDE.md` for full CLI documentation.

### Docker Customizations

`docker-compose.override.yaml` contains local security settings:
- Redis password authentication
- PostgreSQL strong credentials
- SearXNG self-hosted search (port 8888)

### RabbitMQ Disabled (Performance Optimization)

RabbitMQ has been disabled to reduce idle CPU and memory usage. The default `rabbitmq:3-management` image caused ~50% CPU spikes every 5 seconds due to stats collection, even when idle.

**Changes made:**
- `docker-compose.yaml`: Commented out `NUQ_RABBITMQ_URL` env var and `rabbitmq` service
- `apps/api/src/harness.ts`: Made extract-worker conditional (only starts if `NUQ_RABBITMQ_URL` is set)

**What still works:** `/scrape`, `/crawl`, `/map`, `/search` - these use PostgreSQL fallback for job queuing

**What doesn't work:** `/extract` API (LLM-powered data extraction) - requires RabbitMQ

**To re-enable RabbitMQ:**
1. Uncomment `NUQ_RABBITMQ_URL: amqp://rabbitmq:5672` in api environment
2. Uncomment the `rabbitmq` service block
3. Run `docker compose up -d`

When making changes to the API, here are the general steps you should take:
1. Write some end-to-end tests that assert your win conditions, if they don't already exist
  - 1 happy path (more is encouraged if there are multiple happy paths with significantly different code paths taken)
  - 1+ failure path(s)
  - Generally, E2E (called `snips` in the API) is always preferred over unit testing.
  - In the API, always use `scrapeTimeout` from `./lib` to set the timeout you use for scrapes.
  - These tests will be ran on a variety of configurations. You should gate tests in the following manner:
    - If it requires fire-engine: `!process.env.TEST_SUITE_SELF_HOSTED`
    - If it requires AI: `!process.env.TEST_SUITE_SELF_HOSTED || process.env.OPENAI_API_KEY || process.env.OLLAMA_BASE_URL`
2. Write code to achieve your win conditions
3. Run your tests using `pnpm harness jest ...`
  - `pnpm harness` is a command that gets the API server and workers up for you to run the tests. Don't try to `pnpm start` manually.
  - The full test suite takes a long time to run, so you should try to only execute the relevant tests locally, and let CI run the full test suite.
4. Push to a branch, open a PR, and let CI run to verify your win condition.
Keep these steps in mind while building your TODO list.