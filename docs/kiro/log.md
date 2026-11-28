| When | Surface | Agent or workflow | Model | What was asked, in one sentence | Credits used | Commit | Evidence file |
|---|---|---|---|---|---|---|---|
| 2026-11-27 | Kiro IDE | Powers panel | | Looked at the Powers panel: over 20 catalogue powers listed, none installed. Nothing in my current setup needs any of them, and the closest option, Context7, is already running through the project's own mcp.json. | 0 | | powers-panel-2026-11-27.png |
| 2026-11-27 | Kiro IDE | | | Sandbox: not used | 0 | | |
| 2026-11-27 | Kiro IDE and CLI | | | Versions: Kiro IDE 1.5.49 (a2108536), Kiro CLI 3.6.0; model Auto | | | |
| 2026-11-27 | Kiro IDE | Default | Auto | Sitting: repository, first commit, Part 6 (steering, hooks 1, 1b and 2 to 4, MCP file, reviewer agent) | 17.43 | f7f1e90 | |
| 2026-11-27 | by hand | | | Fixed .gitignore by hand | | | |
| 2026-11-28 | by hand | | | After task 1, hook 3's line in hook-log.jsonl at 11:34:17Z (13:34 local time) recorded passed false with 0 passed and 0 failed; the zero counts are a fault of hook 3's script, which reads the first "Tests" progress line and never the Node tests' total. My own npm test at this point passed 9 (Vitest) and 125 (Node); with CI=1, NO_COLOR and FORCE_COLOR set: exit code 0. | | | hooks-7.5-task1-2026-11-28.png |