export interface UndoableDelete {
  /** Start the grace period for `id`; the delete runs when it ends. */
  schedule(id: string): void
  /** Cancel a pending delete. Returns false when nothing was pending. */
  undo(id: string): boolean
  /** Run every pending delete now (e.g. when the screen goes away). */
  flush(): Promise<void>
}

/** Delete with a short window to change one's mind instead of a confirm dialog. */
export function createUndoableDelete(run: (id: string) => Promise<void>, delayMs: number): UndoableDelete {
  const pending = new Map<string, ReturnType<typeof setTimeout>>()
  return {
    schedule(id) {
      const timer = setTimeout(() => {
        pending.delete(id)
        void run(id)
      }, delayMs)
      pending.set(id, timer)
    },
    undo(id) {
      const timer = pending.get(id)
      if (timer === undefined) return false
      clearTimeout(timer)
      pending.delete(id)
      return true
    },
    async flush() {
      const ids = [...pending.keys()]
      for (const id of ids) {
        clearTimeout(pending.get(id))
        pending.delete(id)
      }
      await Promise.all(ids.map((id) => run(id)))
    },
  }
}
