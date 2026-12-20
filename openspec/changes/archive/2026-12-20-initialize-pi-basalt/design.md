# Design

## Context

The repository contains the project brief and the OpenSpec workspace. See proposal.md for the scope of this change.

## Goals / Non-Goals

**Goals**

- Give contributors a reproducible installation and a small set of checks that work on Windows and Linux.
- Prepare the npm metadata and compiler output for the eventual shared Pi and OMP extension.

**Non-goals**

- Loading an extension in either harness, contacting Basalt, and publishing to npm are outside this change.
- The approved model switching, context protection, and adaptive monitoring policies will be specified by the changes that implement them.

## Decisions

- Use npm and a lockfile. CI runs `npm ci` so it uses the same dependency tree as contributors.
- Build with strict TypeScript and emit ESM into `dist/`. Use Node 22.19 or later as the compatibility floor and test it in CI. The eventual OMP loader validation belongs to the provider change.
- Choose mutually compatible versions of TypeScript, Vitest, ESLint, typescript-eslint, and Prettier from their published compatibility ranges. Keep all tooling in devDependencies.
- Use Vitest for future behavioral tests, with offline checks for the foundation. Validate the build and test setup without adding a fake provider or placeholder product behavior.
- Run the same documented commands on Windows and Linux. Preserve the existing project brief.

## Risks / Trade-offs

- Tooling releases can have incompatible peer ranges. Verify the selected versions through a clean install and all repository checks.
- A build check alone cannot establish Pi or OMP compatibility. Validate the real package entry point in the provider registration change.
- No third-party code is imported in this change. Preserve upstream copyright and license notices when later changes copy code.
