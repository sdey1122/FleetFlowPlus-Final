const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const { EventEmitter } = require('node:events');
const actor = { id: '507f1f77bcf86cd799439011', name: 'Example admin', role: 'admin' };
let auditRows = [], written = [], queryFilter, queryLimit, closed = false;
const audit = {
    find(f) { queryFilter = f; return { sort() { return this; }, limit(n) { queryLimit = n; return this; }, lean() { return this; }, then(resolve, reject) { return Promise.resolve(auditRows).then(resolve, reject); }, cursor() { return { async *[Symbol.asyncIterator]() { yield* auditRows; }, async close() { closed = true; } }; } }; },
    create: async (event) => written.push(event),
};
const emptyModel = { find() { return { select() { return { lean: async () => [] }; } }; } };
const original = Module._load;
Module._load = function (name, parent, ...args) {
    if (parent?.filename.endsWith('admin.service.js')) {
        if (name === 'mongoose')
            return {};
        if (name === '../model/audit.model')
            return audit;
        if (name.startsWith('../model/'))
            return emptyModel;
        if (name === './notification.service' || name === '../config/socket')
            return {};
    }
    return original.call(this, name, parent, ...args);
};
const service = require('../src/services/admin.service');
Module._load = original;
const response = () => Object.assign(new EventEmitter(), { headers: {}, chunks: [], destroyed: false, headersSent: false, set(h) { Object.assign(this.headers, h); }, send(b) { this.buffer = b; this.ended = true; }, write(s) { this.chunks.push(s); this.headersSent = true; return true; }, end() { this.ended = true; }, destroy(e) { this.destroyed = true; this.error = e; } });
const sample = () => ({ at: new Date(), actorName: 'Example customer', actorRole: 'customer', action: '/auth/logout', outcome: 'success', status: 200, durationMs: 25, details: {} });
test('Excel export uses selected role and outcome, returns binary XLSX, and records the export', async () => {
    auditRows = [sample()];
    written = [];
    const res = response();
    await service.exportLogs({ format: 'xlsx', role: 'customer', outcome: 'success' }, res, actor);
    assert.equal(queryFilter.actorRole, 'customer');
    assert.equal(queryFilter.outcome, 'success');
    assert.equal(queryLimit, 20001);
    assert.equal(res.buffer.readUInt32LE(0), 0x04034b50);
    assert.match(res.headers['Content-Type'], /spreadsheetml/);
    assert.match(res.headers['Content-Disposition'], /\.xlsx/);
    assert.equal(written[0].details.records, 1);
    assert.equal(written[0].details.format, 'XLSX');
});
test('CSV export retains the readable columns and closes the cursor', async () => {
    auditRows = [sample()];
    written = [];
    closed = false;
    const res = response();
    await service.exportLogs({ format: 'csv' }, res, actor);
    assert.match(res.chunks.join(''), /"Time \(IST\)"/);
    assert.match(res.chunks.join(''), /Example customer/);
    assert.match(res.chunks.join(''), /Account sign-out/);
    assert.equal(closed, true);
    assert.equal(res.ended, true);
    assert.equal(written[0].details.format, 'CSV');
});
test('oversized Excel export rejects before creating a partial workbook', async () => {
    auditRows = Array(20001).fill(sample());
    written = [];
    const res = response();
    await assert.rejects(service.exportLogs({ format: 'xlsx' }, res, actor), { code: 'AUDIT_EXPORT_LIMIT' });
    assert.equal(res.buffer, undefined);
    assert.equal(written.length, 0);
});
