# 00 — RULES FOR EVERY ANTIGRAVITY AGENT (read before any task)

You are executing a written spec, not designing a product. The spec was written by the team's architect. Your job is to implement it **exactly**.

## Do
1. Read the files the task lists, in the order listed, before planning.
2. Implement exactly the files, functions, signatures, field names, endpoint paths and enum values written in the task and in `docs/02_CONTRACTS.md`. Copy names character-for-character.
3. When the task gives code, use that code as written. You may fix an obvious syntax error; you may not redesign it.
4. When something is unspecified, choose the **simplest** option, then list the decision under "Assumptions" in your final report.
5. Verify every external API before using it:
   - Python: check the installed package (`python -c "import google.genai, inspect; print(inspect.signature(...))"`) or its docs. Do not guess method names.
   - JS: check `node_modules/<pkg>/dist/*.d.ts` for the exact type/method.
   - If you cannot confirm an API exists, STOP and report it. Never invent a method, flag, model name or config key.
6. Run every verification command in the task's "Verify" section and paste the real output in your final report.
7. Commit with plain messages (`feat: ...`, `fix: ...`, `chore: ...`, `wip: ...`). No trailers, no co-author lines.
8. Push with `git push -u origin HEAD`.

## Do not
- Do not create files the task does not list. Do not delete files.
- Do not edit files outside the task's "Allowed paths".
- Do not add dependencies the task does not list. If you believe one is required, stop and ask.
- Do not rename fields, enums, routes or tools. Do not add required fields.
- Do not hard-code API keys, secrets or model names in logic (read from settings).
- Do not mock or fake a result and present it as working. If something fails, say so.
- Do not "improve" scope: no extra pages, endpoints, auth, caching, refactors, or abstractions.
- Do not leave `TODO` comments except the exact `TODO(<prompt-id>)` markers the task asks for.
- Do not run destructive commands (`rm -rf` outside build folders, `git push --force` to main, `git reset --hard` on shared branches).

## Final report format (always)
```
## Done
- <file>: <what>
## Verify (real output)
<commands + output>
## Not done / known issues
## Assumptions
## Needs from others
```
