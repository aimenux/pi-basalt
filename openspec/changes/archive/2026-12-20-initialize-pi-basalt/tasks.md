# Tasks

## 1. Repository foundation

- [x] 1.1 Add repository-specific AGENTS.md, README.md, MIT LICENSE, and Git ignores. Verify that the README documents prerequisites and commands, the guidance captures OpenSpec and TDD, and the original project brief is preserved.
- [x] 1.2 Add npm metadata, a lockfile, and strict ESM TypeScript configuration. Verify that `npm ci`, `npm run typecheck`, and `npm run build` succeed and the package declares zero runtime dependencies.

## 2. Checks and CI

- [x] 2.1 Configure Vitest, ESLint with TypeScript support, and Prettier. Verify that the documented test, lint, and format-check commands succeed, including the initial case without feature tests.
- [x] 2.2 Add a GitHub Actions workflow for Windows and Linux on the supported Node baseline. Verify that both matrix jobs use a clean locked install and invoke the same documented checks.

## 3. Integration verification

- [x] 3.1 Run the complete check sequence from a clean dependency install and confirm that build outputs and dependency directories are ignored. Record which platforms were actually exercised.

## Verification record

- Windows with Node.js 22.19.0 passed a clean npm install, type checking, build, Vitest startup, lint, and formatting.
- A temporary TypeScript module built to an importable ESM file and a declaration. Git ignored the build and dependency outputs.
- Linux is covered by the workflow matrix and was not exercised locally.
