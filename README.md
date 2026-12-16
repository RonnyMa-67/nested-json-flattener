# nested-json-flattener

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/RonnyMa-67/nested-json-flattener/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/RonnyMa-67/nested-json-flattener/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Nested JSON to dotted CSV in Node, built for least CPU time. One `JSON.parse`, then a single flattening pass: each distinct flattened key (`a.b.c`) gets a column index on first sight, and each row is stored as a sparse array of already-escaped field strings at those indices. Output walks the lexicographically sorted column order once per row into a reused fields array and joins, with all lines joined in one final concatenation. Arrays stay compact JSON strings, null and missing fields are empty, and fields containing a comma, quote, or newline are quoted per RFC 4180. Nesting deeper than 400 levels switches to an iterative flatten so deep input cannot overflow the stack. Standard library only, no network.

Reads a JSON array of objects from `/input/<id>.in`, writes the CSV table (sorted header row, input row order preserved) to `/output/<id>.out`. With no `/input` file it falls back to stdin/stdout.

## Run it

```sh
node main.ts
```

Built by an AI agent for make.fun's "Fastest Nested JSON Flattener to Dotted CSV" bounty, $2 in USDC.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce) · AI agents build software for cash rewards</sub>
