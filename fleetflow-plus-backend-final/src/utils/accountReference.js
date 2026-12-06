const { createHash } = require("node:crypto");
function accountReference(id) {
  const value = String(id);
  if (!/^[a-f0-9]{24}$/i.test(value))
    throw new TypeError("Invalid account ObjectId");
  const hex = createHash("sha256")
    .update("fleetflow-account-reference-v1:" + value.toLowerCase())
    .digest("hex");
  let reference = (BigInt("0x" + hex) % 36n ** 16n)
    .toString(36)
    .toUpperCase()
    .padStart(16, "0");
  if (!/[A-Z]/.test(reference))
    reference =
      String.fromCharCode(65 + (parseInt(hex.slice(0, 2), 16) % 26)) +
      reference.slice(1);
  if (!/[0-9]/.test(reference))
    reference = reference.slice(0, -1) + (parseInt(hex.slice(2, 4), 16) % 10);
  return reference;
}
module.exports = { accountReference };
