/** Parent-local handoff: no semantic answer, input proof or automatic navigation replay. */
export class NavigationPreparationPending extends Error {
  constructor(readonly rootUri: string, readonly uri: string, readonly documentVersion: number,
    readonly task: Promise<void>) {
    super("Navigation inputs are preparing")
    // The project/group owner outlives this request, including a cancelled caller.
    void task.catch(() => {})
  }
}

export function isNavigationRead(method: string): boolean {
  return method === "define" || method === "typeDefinitions"
}
