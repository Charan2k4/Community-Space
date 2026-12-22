# Supabase CLI project

This folder is the Supabase CLI working directory for the project. Run the CLI from the repository root with `--workdir backend`, or use the npm scripts (`npm run db:push`, `npm run db:inspect`), which do that for you.

- `migrations/` holds the complete database definition. See [`../README.md`](../README.md) for what each file contains and how to add one.
- `config.jsonc` holds the CLI configuration.
- `.temp/` holds local CLI state. It is git-ignored.
