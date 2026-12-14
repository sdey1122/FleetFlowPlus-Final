const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const load = (file, modules, extra = {}) => {
    const exports = {};
    const code = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
    vm.runInNewContext(code, { exports, require: name => { if (name in modules)
            return modules[name]; throw new Error(`Unexpected dependency ${name}`); }, Blob, URL, ...extra });
    return exports;
};
test('audit API requests binary Excel and CSV with original filters and abort signal', async () => {
    const calls = [], payload = new Blob(['mock workbook']);
    const signal = new AbortController().signal;
    const { adminApi } = load('src/services/api/adminApi.ts', { 'axios': { isAxiosError: () => false }, './axiosInstance': { http: { get: async (...args) => { calls.push(args); return { data: payload }; } } } });
    for (const format of ['xlsx', 'csv'])
        assert.equal(await adminApi.exportLogs({ format, role: 'driver', outcome: 'success' }, signal), payload);
    assert.equal(calls[0][0], 'admin-api/logs/export');
    assert.equal(calls[0][1].responseType, 'blob');
    assert.equal(calls[0][1].params.format, 'xlsx');
    assert.equal(calls[0][1].params.role, 'driver');
    assert.equal(calls[0][1].signal, signal);
    assert.equal(calls[1][1].params.format, 'csv');
});
test('binary response error is decoded into a readable API error', async () => {
    const original = { response: { data: new Blob([JSON.stringify({ code: 'AUDIT_EXPORT_LIMIT', message: 'Narrow your date range.' })]) } };
    const { adminApi } = load('src/services/api/adminApi.ts', { 'axios': { isAxiosError: () => true }, './axiosInstance': { http: { get: async () => { throw original; } } } });
    await assert.rejects(adminApi.exportLogs({ format: 'xlsx' }), e => e.code === 'AUDIT_EXPORT_LIMIT' && e.message === 'Narrow your date range.');
});
test('named async thunk retains account guard and returns a serializable object URL', async () => {
    const blob = new Blob(['sample']);
    let guarded = 0, requested;
    const { exportAdminLogs } = load('src/redux/thunks/adminThunks.ts', {
        '@reduxjs/toolkit': { createAsyncThunk: (type, fn) => ({ type, fn }) },
        '../../services/api/adminApi': { adminApi: { exportLogs: async (arg) => { requested = arg; return blob; } } },
        '../../services/helper/errors': { apiError: e => ({ message: e.message }) },
        './requestGuard': { checkedRequest: async (fn) => { guarded++; return fn(); } },
    });
    const url = await exportAdminLogs.fn({ format: 'xlsx' }, { signal: new AbortController().signal, getState: () => ({}), rejectWithValue: e => e });
    assert.equal(exportAdminLogs.type, 'admin/exportAdminLogs');
    assert.equal(guarded, 1);
    assert.equal(requested.format, 'xlsx');
    assert.equal(typeof url, 'string');
    assert.match(url, /^blob:/);
    URL.revokeObjectURL(url);
});
