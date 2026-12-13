import assert from "node:assert/strict"

/** A failed preparation is observable refusal, never a successful semantic answer. */
export async function assertNavigationInputRefused(session, response, uri, documentVersion) {
  if (response.error) {
    assert.equal(response.error.code, -32803, JSON.stringify(response))
    assert.equal(response.result, undefined)
    return
  }
  assert.equal(response.result, null)
  const failed = await session.transport.notification("arkts/navigationPreparation", m =>
    m.params.phase === "failed" && m.params.uri === uri
      && m.params.documentVersion === documentVersion, 5000)
  await session.transport.notification("arkts/navigationPreparation", m =>
    m.params.phase === "preparing" && m.params.uri === uri
      && m.params.preparationId === failed.params.preparationId, 5000)
}
