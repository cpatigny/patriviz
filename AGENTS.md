<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

# Project rules

- Product context: Patriviz is a private French wealth dashboard used to visualize consolidated portfolios across PEA, assurance-vie, CTO, and potentially crypto accounts. UI, copy, and workflows should reflect a serious financial product rather than a generic consumer app.
- Always add tests when introducing or changing behavior. Choose the right level of coverage for the change: unit or component tests for isolated logic and UI, integration tests for database or policy seams, and end-to-end tests for user-facing flows.
- Do not hardcode values that are likely to be reused or changed, such as route paths, status strings, or other shared identifiers. Prefer constants, and if the same value is needed in multiple files, move it into a shared constant module.
- Prefer the existing `shadcn` UI layer in `components/ui` before creating new reusable UI primitives. When a shared control or surface is needed, extend or compose the existing `shadcn` components instead of introducing a parallel abstraction.
- For this project, standardize on the `Base UI`-based `shadcn` components. Do not introduce `Radix`-based primitives or a second UI primitive layer unless explicitly requested.
- Prefer the shared theme tokens in `app/globals.css` for reusable colors, surfaces, borders, and interactive states. When the design language evolves, update the global CSS variables instead of scattering new hardcoded values across components.
- Use one-off color values only for intentionally local experiments or page-specific exceptions. If a color or surface treatment starts repeating, promote it into the shared theme tokens.
- Always document non-trivial code. Add concise documentation for functions, methods, and types when their intent is not obvious from the implementation alone. Add file-level documentation with `@fileoverview` when a file exists to define a policy, shared contract, or other important module-level responsibility.
