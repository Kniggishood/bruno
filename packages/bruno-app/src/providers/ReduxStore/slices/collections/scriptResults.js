const MAX_RUNS = 5;

export function applyScriptResult(collection, { scriptUid, status, exitCode, timestamp }) {
  if (!collection.scriptResults) collection.scriptResults = {};
  const prev = collection.scriptResults[scriptUid] ?? [];
  collection.scriptResults[scriptUid] = [
    { status, exitCode: exitCode ?? null, timestamp },
    ...prev
  ].slice(0, MAX_RUNS);
}

export function getLatestStatus(scriptResults, scriptUid) {
  return scriptResults?.[scriptUid]?.[0]?.status;
}

export function getCollectionHookStatusSummary(scripts, scriptResults) {
  const hasError = scripts.some((script) => getLatestStatus(scriptResults, script.uid) === 'error');
  return { hasError };
}

export function buildScriptResultPayload({ collectionUid, scriptUid, error, exitCode, timestamp }) {
  const failed = error || exitCode === undefined || exitCode !== 0;
  return {
    collectionUid,
    scriptUid,
    status: failed ? 'error' : 'success',
    exitCode: typeof exitCode === 'number' ? exitCode : null,
    timestamp
  };
}
