// Test reporter for `pnpm test:ci`: names every skipped test or suite and fails
// the run. It reads the events because Node's summary does not count a skipped
// suite: a run that skips one still reports `skipped 0`.

import type { TestEvent } from "node:test/reporters";

export default async function* noSkips(events: AsyncIterable<TestEvent>): AsyncGenerator<string> {
  for await (const { type, data } of events) {
    if (type !== "test:pass" || data.skip === undefined) continue;
    process.exitCode = 1;
    yield `skipped, but every suite must run: ${data.name}\n`;
  }
}
