import { describe, expect, it } from "vitest";
import {
  createSaveQueue,
  readSaveReply,
  type SaveQueueState,
  type SendResult,
} from "@/lib/autosave-core";

/** A queue whose saves finish only when the test says so. */
function setup() {
  const sent: string[][] = [];
  const replies: ((r: SendResult) => void)[] = [];
  const states: SaveQueueState[] = [];
  const saves = createSaveQueue((s) => states.push(s));
  const send = (ids: string[]) => {
    sent.push(ids);
    return new Promise<SendResult>((resolve) => replies.push(resolve));
  };
  const queue = { ...saves, flush: () => saves.flush(send) };
  return { queue, sent, replies, states };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("createSaveQueue", () => {
  it("makes a flush wait for a save already in flight", async () => {
    const { queue, sent, replies } = setup();
    queue.mark("q1");
    void queue.flush();

    let done = false;
    const submit = queue.flush().then((ok) => {
      done = true;
      return ok;
    });
    await settle();
    expect(done).toBe(false);

    replies[0]("saved");
    expect(await submit).toBe(true);
    expect(sent).toEqual([["q1"]]);
  });

  it("sends a change made during a save, after that save", async () => {
    const { queue, sent, replies, states } = setup();
    queue.mark("q1");
    void queue.flush();
    queue.mark("q1");
    const second = queue.flush();
    await settle();
    expect(sent).toHaveLength(1);

    replies[0]("saved");
    await settle();
    expect(sent).toEqual([["q1"], ["q1"]]);
    replies[1]("saved");
    expect(await second).toBe(true);
    expect(states).toEqual(["saving", "saving", "saving", "saved"]);
  });

  it("reports a failed save and sends it again next time", async () => {
    const { queue, sent, replies, states } = setup();
    queue.mark("q1");
    const first = queue.flush();
    replies[0]("failed");
    expect(await first).toBe(false);
    expect(states.at(-1)).toBe("error");
    expect(queue.unsaved()).toEqual(["q1"]);

    const second = queue.flush();
    replies[1]("saved");
    expect(await second).toBe(true);
    expect(sent).toEqual([["q1"], ["q1"]]);
  });

  it("treats a thrown error as a failed save", async () => {
    const queue = createSaveQueue(() => {});
    queue.mark("q1");
    expect(await queue.flush(() => Promise.reject(new Error("offline")))).toBe(false);
  });

  it("does not hold up a submit over a refused answer", async () => {
    const { queue, replies, states } = setup();
    queue.mark("q1");
    const flushed = queue.flush();
    replies[0]("refused");
    expect(await flushed).toBe(true);
    expect(states.at(-1)).toBe("error");
    expect(queue.unsaved()).toEqual([]);
  });

  it("counts a save in flight as unsaved", async () => {
    const { queue, replies } = setup();
    queue.mark("q1");
    const flushed = queue.flush();
    queue.mark("q2");
    expect(queue.unsaved()).toEqual(["q1", "q2"]);
    replies[0]("saved");
    await flushed;
    expect(queue.unsaved()).toEqual(["q2"]);
  });

  it("does not bring back a question cleaned during a failed save", async () => {
    const { queue, replies } = setup();
    queue.mark("q1");
    const flushed = queue.flush();
    queue.clean("q1");
    replies[0]("failed");
    expect(await flushed).toBe(true);
  });
});

describe("readSaveReply", () => {
  it("separates final replies from ones worth retrying", () => {
    expect(readSaveReply(200, { saved: 1 })).toBe("saved");
    expect(readSaveReply(409, null)).toBe("refused");
    expect(readSaveReply(410, null)).toBe("refused");
    expect(readSaveReply(400, { error: "Invalid answer", saved: 0 })).toBe("refused");
    // Nothing in this batch was kept, so a submit must not go ahead.
    expect(readSaveReply(400, { error: "Invalid request" })).toBe("failed");
    expect(readSaveReply(401, null)).toBe("failed");
    expect(readSaveReply(500, null)).toBe("failed");
  });
});
