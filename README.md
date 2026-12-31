# Systems Engineering Lab & Open-Source CLI Manuals (`jangys0.github.io`)

Live documentation & interactive benchmarks: **https://jangys0.github.io/**  
Korean engineering hub: **https://jangys0.github.io/ko/**  
Companion 100% client-side browser suite: **[NerdKit (`global-utils.com`)](https://global-utils.com/en)**

## Included Benchmarks & Specifications

- **[2026 Open-Weights LLM KV-Cache & GPU VRAM Benchmark](https://jangys0.github.io/benchmarks/llm-kv-cache-vram-2026/)** — Exact byte-level memory formulas comparing MHA, GQA-8, DeepSeek 576-dim MLA, and hybrid linear attention (`npx llm-vram-calc`).
- **[PostgreSQL `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` Triage](https://jangys0.github.io/guides/postgresql-explain-json-triage/)** — Shared buffer hit ratio, 8 KiB temp-file external merge sort spill detection (`npx pg-explain-hotspot`), and SQL DDL to Drizzle/Prisma migration rules.
- **[Zero-Trust Local Sanitization for HAR 1.2, `.env`, JWKS & MCP](https://jangys0.github.io/guides/zero-trust-har-env-mcp-security/)** — Five credential leak vectors inside Chrome HAR exports (`npx har-redact`, `npx nerdkit-mcp`).
- **[OpenAPI 3.1 & Zod to Strict-Mode LLM Structured Outputs](https://jangys0.github.io/guides/openapi-31-strict-llm-tool-schemas/)** — Multi-provider JSON Schema strictness linter for OpenAI `strict: true`, Gemini `responseSchema`, and Claude tool calling (`npx openapi-zod-lint`), plus in-browser Apache Parquet footer diagnostics.
- **[Docker Compose to Kubernetes Migration Checklist](https://jangys0.github.io/guides/docker-compose-to-kubernetes-checklist/)** — `CMD-SHELL` wrapping, binary `Mi`/`Gi` memory units, RFC 1123 volume names, VPC CIDR splitting, and ReDoS-safe Ingress rules (`npx redos-lint`, `npx uuidv7-inspect`).

## License

MIT © [Yunseok Jang (`JangYS0`)](https://github.com/JangYS0)
