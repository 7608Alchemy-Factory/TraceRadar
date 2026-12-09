import data from "./demo-data.json";
import type { Inbox, RunDetail } from "./types";

const sample = "/topics/" + data.topicId;
const initial: Record<string, unknown> = data.initial;
const completed: Record<string, unknown> = data.completed;
const shared: Record<string, unknown> = data.shared;
const finalRuns = completed[sample + "/runs"] as RunDetail["run"][];
const finalRunId = finalRuns[0].run_id;
let finishAt = 0;
const readAt = new Map<string, string>();

function markRead(inbox: Inbox): Inbox {
  const items = inbox.items.map((item) => ({
    ...item, read_at: readAt.get(item.notification_id) ?? item.read_at,
  }));
  return { ...inbox, items, unread: items.filter((item) => !item.read_at).length };
}

export function demoRequest(path: string, options?: RequestInit): unknown {
  const method = options?.method ?? "GET";
  const state = finishAt && Date.now() >= finishAt ? completed : initial;
  if (path === sample + "/runs" && method === "POST") {
    const input = JSON.parse(String(options?.body ?? "{}"));
    if (input.provider === "mock" && !input.manual_items && !input.agent_mode) {
      finishAt ||= Date.now() + 900;
      return { run_id: finalRunId, status: state === completed ? "completed" : "running" };
    }
  }
  if (path === "/runs/" + finalRunId && finishAt && state === initial && method === "GET") {
    const recordedRun = completed[path] as RunDetail;
    return { ...recordedRun, run: { ...recordedRun.run, status: "running", completed_at: null }, steps: [], evidence: [] };
  }
  if (path === sample + "/source-recommendations" && method === "POST") return shared[path];

  const inbox = state["/inbox"] as Inbox;
  if (method === "POST" && (path === "/inbox/read-all" || /^\/inbox\/[^/]+\/read$/.test(path))) {
    const at = new Date().toISOString();
    inbox.items.forEach((item) => {
      if (path === "/inbox/read-all" || path === "/inbox/" + item.notification_id + "/read") {
        readAt.set(item.notification_id, at);
      }
    });
    return markRead(inbox);
  }
  if (method === "GET") {
    if (path === "/inbox") return markRead(inbox);
    if (path.startsWith("/workspace-updates")) {
      const update = (state[path] ?? state["/workspace-updates"]) as {
        inbox: Inbox; schedules: unknown[]; topic_inbox: Inbox | null;
      };
      return { ...update, inbox: markRead(update.inbox), topic_inbox: update.topic_inbox && markRead(update.topic_inbox) };
    }
    if (Object.hasOwn(state, path)) return state[path];
    if (Object.hasOwn(shared, path)) return shared[path];
  }

  throw new Error("演示版仅支持浏览示例与模拟检查。 This demo uses fixed sample data and simulated checks.");
}
