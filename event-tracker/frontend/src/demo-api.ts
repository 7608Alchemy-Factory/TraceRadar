import data from "./demo-data.json";
import { extraSamples, type DemoSample } from "./demo-cases";
import type { Inbox, InboxItem, Run, RunDetail, Topic } from "./types";

const shared: Record<string, unknown> = data.shared;
const completed: Record<string, unknown> = data.completed;
const recordedRuns = completed["/topics/" + data.topicId + "/runs"] as Run[];
const samples: DemoSample[] = [{
  topic: (shared["/topics"] as Topic[])[0],
  initial: data.initial,
  completed,
  finalRun: completed["/runs/" + recordedRuns[0].run_id] as RunDetail,
}, ...extraSamples];
const finishTimes = new Map<string, number>();
const readTimes = new Map<string, string>();

function stage(sample: DemoSample) {
  return Date.now() >= (finishTimes.get(sample.topic.topic_id) ?? Infinity)
    ? sample.completed : sample.initial;
}

function collectInbox(topicId?: string): Inbox {
  const items = samples
    .filter((sample) => !topicId || sample.topic.topic_id === topicId)
    .flatMap((sample) => (stage(sample)["/inbox"] as Inbox).items)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((item) => ({ ...item, read_at: readTimes.get(item.notification_id) ?? item.read_at }));
  return {
    items, unread: items.filter((item) => !item.read_at).length,
    latest_immediate_id: items.find((item) => item.action === "immediate")?.notification_id ?? null,
  };
}

export function demoRequest(path: string, options?: RequestInit): unknown {
  const method = options?.method ?? "GET";
  if (method === "POST") {
    const sample = samples.find((item) => path === "/topics/" + item.topic.topic_id + "/runs");
    if (sample) {
      const input = JSON.parse(String(options?.body ?? "{}"));
      if (input.provider === "mock" && !input.manual_items && !input.agent_mode) {
        const id = sample.topic.topic_id;
        if (!finishTimes.has(id)) finishTimes.set(id, Date.now() + 900);
        return { run_id: sample.finalRun.run.run_id, status: stage(sample) === sample.completed ? "completed" : "running" };
      }
    }
    if (path.endsWith("/source-recommendations")) {
      for (const item of samples) {
        if (Object.hasOwn(stage(item), path)) return stage(item)[path];
      }
      if (Object.hasOwn(shared, path)) return shared[path];
    }
    if (path === "/inbox/read-all" || /^\/inbox\/[^/]+\/read$/.test(path)) {
      const at = new Date().toISOString();
      for (const item of collectInbox().items) {
        if (path === "/inbox/read-all" || path === "/inbox/" + item.notification_id + "/read") {
          readTimes.set(item.notification_id, at);
        }
      }
      return collectInbox();
    }
  }
  if (method === "GET") {
    if (path === "/topics") return samples.map((sample) => sample.topic);
    if (path === "/inbox") return collectInbox();
    if (path === "/radar") {
      return samples.flatMap((sample) => stage(sample)["/radar"] as Pick<InboxItem, "event_id" | "topic_id">[]);
    }
    const url = new URL(path, "https://demo.invalid");
    if (url.pathname === "/workspace-updates") {
      const id = url.searchParams.get("topic_id");
      return { schedules: [], inbox: collectInbox(), topic_inbox: id ? collectInbox(id) : null };
    }
    for (const sample of samples) {
      const result = stage(sample);
      if (Object.hasOwn(result, path)) return result[path];
      if (path === "/runs/" + sample.finalRun.run.run_id && finishTimes.has(sample.topic.topic_id)) {
        return { run: { ...sample.finalRun.run, status: "running", completed_at: null }, steps: [], evidence: [] };
      }
    }
    if (Object.hasOwn(shared, path)) return shared[path];
  }
  throw new Error("演示版仅支持浏览示例与模拟检查。 This demo uses fixed sample data and simulated checks.");
}
