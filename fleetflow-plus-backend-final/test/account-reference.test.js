const test = require("node:test");
const assert = require("node:assert/strict");
const { accountReference } = require("../src/utils/accountReference");
test("public references are stable, alphanumeric and distinct even for adjacent ObjectIds", () => {
  const ids = Array.from(
    { length: 1000 },
    (_, i) => "507f1f77bcf86cd799" + i.toString(16).padStart(6, "0"),
  );
  const refs = ids.map(accountReference);
  assert.equal(new Set(refs).size, ids.length);
  for (let i = 0; i < ids.length; i++) {
    assert.match(refs[i], /^[A-Z0-9]{16}$/);
    assert.match(refs[i], /[A-Z]/);
    assert.match(refs[i], /[0-9]/);
    assert.equal(accountReference(ids[i].toUpperCase()), refs[i]);
  }
  assert.notEqual(refs[0], refs[1]);
});
