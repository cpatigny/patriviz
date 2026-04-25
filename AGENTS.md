<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

# Project rules

- Product context: Patriviz is a private French wealth dashboard used to visualize consolidated portfolios across PEA, assurance-vie, CTO, and potentially crypto accounts. UI, copy, and workflows should reflect a serious financial product rather than a generic consumer app.
- Always add tests when introducing or changing behavior. Choose the right level of coverage for the change: unit or component tests for isolated logic and UI, integration tests for database or policy seams, and end-to-end tests for user-facing flows.
- Do not hardcode values that are likely to be reused or changed, such as route paths, status strings, or other shared identifiers. Prefer constants, and if the same value is needed in multiple files, move it into a shared constant module.
- Always document non-trivial code. Add concise documentation for functions, methods, and types when their intent is not obvious from the implementation alone. Add file-level documentation with `@fileoverview` when a file exists to define a policy, shared contract, or other important module-level responsibility.
