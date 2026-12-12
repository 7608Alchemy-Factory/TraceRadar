import type { Dashboard, Evidence, EvidenceDecision, Event, EventDetail, EventState, InboxItem, Run, RunDetail, Source, Topic, Transition } from "./types";

type Milestone = { date: string; title: string; status: string; summary: string; url: string };
type Case = { id: string; title: string; event: string; description: string; tag: string; source: string; milestones: Milestone[] };

const lebronFixture = "https://github.com/7608Alchemy-Factory/TraceRadar/blob/1e8f291335aa685cf41a6aad21912bca9df57bef/event-tracker/fixtures/lbj_2026_extended/all.json";

const cases: Case[] = [
  {
    id: "hk-autonomous-shuttle",
    title: "香港自动驾驶穿梭巴士",
    event: "北大屿山自动驾驶跨区试验",
    description: "重放香港运输署公布的机场岛、东涌及欣澳试验进展，区分道路试验和正式运营。",
    tag: "technology",
    source: "香港运输署 · 官方公告",
    milestones: [
      { date: "2026-02-23", title: "运输署批准北大屿山跨区试验", status: "已批准跨区试验",
        summary: "试验路线扩展，从机场岛连接至东涌市中心及欣澳。",
        url: "https://www.info.gov.hk/gia/general/202602/23/P2026022300418p.htm" },
      { date: "2026-04-25", title: "运输署公布载客试验进度", status: "载客试验扩大",
        summary: "机场岛载客试验的同时运行车辆增至 20 辆，东涌试验增至 8 辆。",
        url: "https://www.info.gov.hk/gia/general/202604/25/P2026042400645p.htm" },
      { date: "2026-10-10", title: "工作小组到东涌视察并试乘", status: "东涌实地试乘完成",
        summary: "运输署工作小组视察东涌试验，并分批试乘自动驾驶私家车。此次试乘属于道路试验。",
        url: "https://www.info.gov.hk/gia/general/202610/10/P2026100900583.htm" },
    ],
  },
  {
    id: "lebron-free-agency",
    title: "勒布朗·詹姆斯转会示例",
    event: "勒布朗·詹姆斯自由球员动向（模拟）",
    description: "来自项目的模拟转会语料。时间线演示如何区分媒体推测、离队意向和球队接触，所有条目均为示例。",
    tag: "sports",
    source: "TraceRadar · 勒布朗转会模拟语料",
    milestones: [
      { date: "2026-06-28", title: "示例：媒体推测留队或另寻球队", status: "媒体推测",
        summary: "模拟报道把续留湖人列为一种可能，同时提及勇士。此阶段没有球员决定或签约确认。", url: lebronFixture },
      { date: "2026-06-30", title: "示例：媒体报道离队意向", status: "据报道有离队意向",
        summary: "模拟报道指球员计划在下赛季效力其他球队。意向报道没有确认下一支球队。", url: lebronFixture },
      { date: "2026-06-30", title: "示例：有球队在自由市场接触", status: "据报道有球队接触，未确认签约",
        summary: "新的模拟报道把森林狼列为接触方。接触记录保留为线索，没有被当作协议或正式签约。", url: lebronFixture },
    ],
  },
];

const timestamp = (date: string, hour = "09") => date + "T" + hour + ":00:00Z";
export type DemoSample = {
  topic: Topic;
  initial: Record<string, unknown>;
  completed: Record<string, unknown>;
  finalRun: RunDetail;
};

export function buildSample(example: Case): DemoSample {
  const topic: Topic = {
    topic_id: example.id, title: example.title, description: example.description,
    status: "active", notification_preferences: "standard", tags: [example.tag], exclusions: [],
    created_at: timestamp(example.milestones[0].date), updated_at: timestamp(example.milestones[0].date),
  };
  const source: Source = { source_id: example.id + "-archive", name: example.source,
    type: "fixture", endpoint: "fixture://" + example.id, config: {} };
  const eventId = example.id + "-event";
  const items: Evidence[] = example.milestones.map((item, index) => {
    const id = example.id + "-evidence-" + (index + 1);
    const time = timestamp(item.date, String(9 + index).padStart(2, "0"));
    return { evidence_id: id, canonical_evidence_id: id, external_id: id, content_hash: id,
      source_id: source.source_id, title: item.title, content: item.summary, url: item.url,
      published_at: time, fetched_at: time, relation: "supporting" };
  });
  function eventState(count: number): EventState {
    const evidence = items.slice(0, count);
    return {
      current_status: example.milestones[count - 1].status,
      timeline: evidence.map((item) => ({ occurred_at: item.published_at, description: item.title, evidence_ids: [item.evidence_id] })),
      key_facts: evidence.map((item) => ({ fact: item.content, evidence_ids: [item.evidence_id] })),
      sources: evidence.map((item) => item.evidence_id),
    };
  }
  const details = items.map((item, index): RunDetail => {
    const id = example.id + "-run-" + (index + 1);
    const run: Run = {
      run_id: id, topic_id: topic.topic_id, status: "completed", provider: "mock", trigger_type: "manual",
      fixture_batch_id: String(index + 1), started_at: item.fetched_at, completed_at: item.fetched_at,
      counts: { fetched: 1, committed: 1, skipped: 0, review: 0, irrelevant: 0, no_change: 0, errors: 0, unprocessed: 0 },
      error: null, snapshot: { sources: [source] },
    };
    return { run, evidence: [{ source_id: source.source_id, external_id: item.external_id, evidence_id: item.evidence_id,
      title: item.title, status: "committed", attempts: 1, error: null }],
      steps: [{ step_id: id + "-commit", sequence: 1, step_name: "commit_state", evidence_id: item.evidence_id,
        status: "completed", attempt: 1, input_refs: [item.evidence_id], output_refs: [eventId],
        decision: { simulated: true, summary: item.title }, error: null, started_at: item.fetched_at, completed_at: item.fetched_at }] };
  });
  function snapshot(count: number): Record<string, unknown> {
    const evidence = items.slice(0, count);
    const event: Event = { event_id: eventId, topic_id: topic.topic_id, title: example.event, state: eventState(count),
      version: count, created_at: evidence[0].fetched_at, updated_at: evidence[count - 1].fetched_at };
    const history: Transition[] = evidence.map((item, index) => ({
      transition_id: item.evidence_id + "-transition", run_id: details[index].run.run_id,
      before_state: index ? eventState(index) : null, after_state: eventState(index + 1),
      evidence_ids: [item.evidence_id], committed_at: item.fetched_at,
    }));
    const notices = history.map((item, index): InboxItem & { provider: "mock" } => ({
      notification_id: item.transition_id + "-notice", event_id: eventId, topic_id: topic.topic_id,
      transition_id: item.transition_id, provider: "mock", action: "digest", priority: "routine", reason_codes: [],
      created_at: item.committed_at, read_at: null, topic_title: topic.title, event_title: event.title,
      summary: evidence[index].content,
    })).reverse();
    const runs = details.slice(0, count).map((detail) => detail.run).reverse();
    const dashboard: Dashboard = { topic, approved_sources: [source], events: [event], recent_runs: runs,
      reviews: [], review_resolutions: [], notification_counts: { immediate: 0, digest: notices.length, record_only: 0 } };
    const eventDetail: EventDetail = { event, history, evidence, updates: notices, reviews: [] };
    const decisions: EvidenceDecision[] = evidence.map((item) => ({ evidence: item, status: "completed", assessment: null, error: null }));
    const base = "/topics/" + topic.topic_id;
    return {
      [base]: { topic, approved_sources: [source] }, [base + "/dashboard"]: dashboard,
      [base + "/source-recommendations"]: { sources: [source] }, [base + "/evidence"]: decisions,
      [base + "/notifications"]: notices, [base + "/runs"]: runs, ["/events/" + eventId]: eventDetail,
      "/inbox": { items: notices }, "/radar": [{ event_id: eventId, topic_id: topic.topic_id, title: event.title, updated_at: event.updated_at }],
      ...Object.fromEntries(details.slice(0, count).map((detail) => ["/runs/" + detail.run.run_id, detail])),
    };
  }
  return { topic, initial: snapshot(items.length - 1), completed: snapshot(items.length), finalRun: details[details.length - 1] };
}

export const extraSamples = cases.map(buildSample);
