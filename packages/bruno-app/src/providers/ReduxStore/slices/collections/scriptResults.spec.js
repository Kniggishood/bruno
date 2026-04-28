/**
 * @jest-environment node
 */
import {
  applyScriptResult,
  getLatestStatus,
  getCollectionHookStatusSummary,
  buildScriptResultPayload
} from './scriptResults';

describe('applyScriptResult', () => {
  test('records the first completed run as a single-item array', () => {
    const col = {};
    applyScriptResult(col, { scriptUid: 'uid-1', status: 'success', exitCode: 0, timestamp: 't1' });
    expect(col.scriptResults['uid-1']).toEqual([{ status: 'success', exitCode: 0, timestamp: 't1' }]);
  });

  test('prepends newer runs so index 0 is always the latest', () => {
    const col = {};
    applyScriptResult(col, { scriptUid: 'uid-1', status: 'error', exitCode: 1, timestamp: 't1' });
    applyScriptResult(col, { scriptUid: 'uid-1', status: 'success', exitCode: 0, timestamp: 't2' });
    expect(col.scriptResults['uid-1'][0]).toEqual({ status: 'success', exitCode: 0, timestamp: 't2' });
    expect(col.scriptResults['uid-1'][1]).toEqual({ status: 'error', exitCode: 1, timestamp: 't1' });
  });

  test('caps history at 5 runs, discarding the oldest', () => {
    const col = {};
    for (let i = 1; i <= 6; i++) {
      applyScriptResult(col, { scriptUid: 'uid-1', status: 'success', exitCode: 0, timestamp: `t${i}` });
    }
    expect(col.scriptResults['uid-1']).toHaveLength(5);
    expect(col.scriptResults['uid-1'][0].timestamp).toBe('t6');
  });

  test('does not disturb runs for other scripts', () => {
    const col = {};
    applyScriptResult(col, { scriptUid: 'uid-a', status: 'success', exitCode: 0, timestamp: 't0' });
    applyScriptResult(col, { scriptUid: 'uid-b', status: 'error', exitCode: 1, timestamp: 't1' });
    expect(col.scriptResults['uid-a']).toHaveLength(1);
    expect(col.scriptResults['uid-a'][0].timestamp).toBe('t0');
  });

  test('stores null exitCode when not provided', () => {
    const col = {};
    applyScriptResult(col, { scriptUid: 'uid-1', status: 'success', timestamp: 't1' });
    expect(col.scriptResults['uid-1'][0].exitCode).toBeNull();
  });
});

describe('getLatestStatus', () => {
  test('returns the status of the most recent run', () => {
    const results = { 'uid-1': [{ status: 'success', exitCode: 0, timestamp: 't2' }, { status: 'error', exitCode: 1, timestamp: 't1' }] };
    expect(getLatestStatus(results, 'uid-1')).toBe('success');
  });

  test('returns undefined when no runs exist for the script', () => {
    expect(getLatestStatus({}, 'uid-1')).toBeUndefined();
  });

  test('returns undefined when scriptResults itself is missing', () => {
    expect(getLatestStatus(undefined, 'uid-1')).toBeUndefined();
  });

  test('returns undefined when the run array is empty', () => {
    expect(getLatestStatus({ 'uid-1': [] }, 'uid-1')).toBeUndefined();
  });
});

describe('getCollectionHookStatusSummary', () => {
  test('reports no error when there are no scripts', () => {
    expect(getCollectionHookStatusSummary([], {})).toEqual({ hasError: false });
  });

  test('reports no error when scripts have never run', () => {
    const scripts = [{ uid: 'a' }, { uid: 'b' }];
    expect(getCollectionHookStatusSummary(scripts, {})).toEqual({ hasError: false });
  });

  test('reports an error when any script\'s most recent run failed', () => {
    const scripts = [{ uid: 'a' }, { uid: 'b' }];
    const results = {
      a: [{ status: 'success', exitCode: 0, timestamp: 't1' }],
      b: [{ status: 'error', exitCode: 1, timestamp: 't1' }]
    };
    expect(getCollectionHookStatusSummary(scripts, results)).toEqual({ hasError: true });
  });

  test('only inspects the latest run per script — old failures behind a fresh success do not count', () => {
    const scripts = [{ uid: 'a' }];
    const results = {
      a: [
        { status: 'success', exitCode: 0, timestamp: 't2' },
        { status: 'error', exitCode: 1, timestamp: 't1' }
      ]
    };
    expect(getCollectionHookStatusSummary(scripts, results)).toEqual({ hasError: false });
  });
});

describe('buildScriptResultPayload', () => {
  test('marks exit-zero runs as success', () => {
    const payload = buildScriptResultPayload({
      collectionUid: 'col-1', scriptUid: 'uid-1', exitCode: 0, timestamp: 't1'
    });
    expect(payload).toEqual({
      collectionUid: 'col-1', scriptUid: 'uid-1', status: 'success', exitCode: 0, timestamp: 't1'
    });
  });

  test('marks non-zero exit codes as error', () => {
    const payload = buildScriptResultPayload({
      collectionUid: 'col-1', scriptUid: 'uid-1', exitCode: 2, timestamp: 't1'
    });
    expect(payload.status).toBe('error');
    expect(payload.exitCode).toBe(2);
  });

  test('marks runs with an error message as error and stores null exitCode', () => {
    const payload = buildScriptResultPayload({
      collectionUid: 'col-1', scriptUid: 'uid-1', error: 'spawn failed', timestamp: 't1'
    });
    expect(payload.status).toBe('error');
    expect(payload.exitCode).toBeNull();
  });

  test('treats undefined exitCode (process never started) as error with null exitCode', () => {
    const payload = buildScriptResultPayload({
      collectionUid: 'col-1', scriptUid: 'uid-1', timestamp: 't1'
    });
    expect(payload.status).toBe('error');
    expect(payload.exitCode).toBeNull();
  });
});
