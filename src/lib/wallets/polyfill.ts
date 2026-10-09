// Browser globals the wallet libraries expect (Node-style Buffer/global/process).
import { Buffer } from "buffer";
const g = globalThis as any;
g.Buffer ??= Buffer;
g.global ??= globalThis;
g.process ??= {};
g.process.env ??= {};
g.process.browser ??= true;
g.process.version ??= "";
g.process.versions ??= {};
g.process.nextTick ??= (fn: (...a: unknown[]) => void, ...a: unknown[]) => queueMicrotask(() => fn(...a));
