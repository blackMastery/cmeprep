/**
 * The queue behind answer autosave. Pure: the hook supplies the network call.
 *
 * One save runs at a time, and `flush` waits for the one in flight. Submitting
 * scores whatever the server holds, so returning while a save was still
 * travelling would score the student's last answer as blank.
 */

/** "refused": the server won't take it however often it is sent. */
export type SendResult = "saved" | "failed" | "refused";

export type SaveQueueState = "saving" | "saved" | "error";

export type SendAnswers = (ids: string[]) => Promise<SendResult>;

export function createSaveQueue(onState: (state: SaveQueueState) => void) {
  const dirty = new Set<string>();
  let sending = new Set<string>();
  let running: Promise<void> | null = null;

  async function run(send: SendAnswers) {
    sending = new Set(dirty);
    dirty.clear();
    onState("saving");

    let result: SendResult;
    try {
      result = await send([...sending]);
    } catch {
      result = "failed";
    }

    // Put back for the next try, except any marked clean meanwhile.
    if (result === "failed") sending.forEach((id) => dirty.add(id));
    sending = new Set();
    running = null;

    if (result !== "saved") onState("error");
    // Changed again while this save was travelling: not all saved yet.
    else onState(dirty.size > 0 ? "saving" : "saved");
  }

  return {
    mark(id: string) {
      dirty.add(id);
    },
    /** Forget a question whose answer is locked some other way. */
    clean(id: string) {
      dirty.delete(id);
      sending.delete(id);
    },
    /** Everything the server has not confirmed, saves in flight included. */
    unsaved(): string[] {
      return [...new Set([...sending, ...dirty])];
    },
    /**
     * Save everything outstanding. False when something is still unsaved and
     * worth another try; a refused answer is not, so it never holds up a
     * submit.
     */
    async flush(send: SendAnswers): Promise<boolean> {
      while (running) await running;
      if (dirty.size === 0) return true;
      running = run(send);
      await running;
      return dirty.size === 0;
    },
  };
}

/**
 * What the autosave route's reply means. 409 (already submitted) and 410 (out
 * of time) are final. A 400 is final only when it reports a `saved` count:
 * the route then kept every answer but the invalid one.
 */
export function readSaveReply(status: number, body: unknown): SendResult {
  if (status >= 200 && status < 300) return "saved";
  if (status === 409 || status === 410) return "refused";
  const partial =
    status === 400 && typeof body === "object" && body !== null && "saved" in body;
  return partial ? "refused" : "failed";
}
