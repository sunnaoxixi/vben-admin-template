# Repository Guidelines

## Project Structure & Module Organization

This is a pnpm/Turborepo monorepo for Vue 3 and TypeScript. Deployable Vite apps live in `apps/web-*`; each app keeps implementation in `src/` and static assets in `public/`. Reusable runtime code belongs in `packages/`, with framework foundations under `packages/@core/` and integration features under `packages/effects/`. Shared build, lint, and TypeScript configuration lives in `internal/`; repository utilities are in `scripts/`. VitePress documentation is maintained under `docs/`. Keep unit tests beside the code they cover, either as `*.test.ts` or in `__tests__/`.

## Build, Test, and Development Commands

Use Node 24.16 (see `.node-version`) and pnpm 11.7.0.

- `pnpm install`: install all workspace dependencies and hooks.
- `pnpm dev`: select and start a development target; `pnpm dev:antd` starts the Ant Design app directly. Equivalent scripts exist for `ele`, `naive`, `tdesign`, and `antdv-next`.
- `pnpm build`: build all workspaces through Turbo; use `pnpm build:antd` for one app.
- `pnpm test:unit`: run the Vitest suite once in `happy-dom`.
- `pnpm lint` / `pnpm format`: check code or apply repository formatting.
- `pnpm check`: run circular-dependency, dependency, type, and spelling checks.

## Coding Style & Naming Conventions

Follow `.editorconfig`: two-space indentation, LF endings, final newlines, single quotes, and a 100-character line target. Use TypeScript and Vue `<script lang="ts" setup>` for new components. Prefer kebab-case filenames, camelCase functions, `useXxx` composables, and PascalCase types or rendered components. Preserve established import aliases such as `@vben/*` and app-local `#/`. Oxfmt, Oxlint, ESLint, and Stylelint are enforced by the pre-commit hook.

## Testing Guidelines

Vitest is the unit-test framework; Vue tests run in `happy-dom`. Name tests `feature.test.ts`, use behavior-focused `describe`/`it` text, and add regression coverage for fixes. No numeric coverage threshold is configured, but changed behavior should be exercised. Run one file with `pnpm test:unit path/to/feature.test.ts` before running the full suite.

## Commit & Pull Request Guidelines

Commitlint enforces Conventional Commits, for example `fix(@vben/request): handle aborted upload`. Use `pnpm commit` for the guided prompt; common types include `feat`, `fix`, `refactor`, `docs`, `test`, and `chore`. Keep headers under 108 characters. PRs should target the relevant branch, explain the change and motivation, link related issues, and include tests and documentation where applicable. Add before/after screenshots for visible UI changes. Use a conventional, lowercase PR title and avoid incidental `pnpm-lock.yaml` changes.
