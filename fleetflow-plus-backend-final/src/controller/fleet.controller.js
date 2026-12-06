const service = require("../services/fleet.service");
const tips = require("../services/tip.service");
const { success } = require("../utils/apiResponse");
const handler = (fn) => async (req, res) =>
  success(res, 200, "Request completed", await fn(req));
exports.dashboard = handler((r) => service.dashboard(r.user, r.query));
exports.createVehicle = handler(async (r) => {
  const vehicle = await service.createVehicle(r.user, r.body);
  require("../config/socket").operationsChanged(r.user.id);
  return vehicle;
});
exports.updateFuel = handler((r) =>
  service.updateFuel(r.user, r.params.id, r.body),
);
exports.inspect = handler((r) => service.inspect(r.user, r.params.id, r.body));
exports.candidates = handler((r) => service.candidates(r.user, r.params.id));
exports.assign = handler((r) => service.assign(r.user, r.params.id, r.body));
exports.manualLocation = handler((r) => service.manualLocation(r.user, r.body));
exports.location = handler((r) => service.location(r.user, r.body));
exports.advance = handler((r) => service.advance(r.user, r.params.id, r.body));
exports.detail = handler((r) => service.detail(r.user, r.params.id));
exports.image = handler((r) => service.image(r.user, r.params.id));
exports.tipCheckout = handler((r) =>
  tips.checkout(r.user, r.params.id, r.body.amount),
);
exports.tipVerify = handler((r) => tips.verify(r.user, r.params.id, r.body));
exports.tipSync = handler((r) => tips.sync(r.user, r.params.id));
exports.roadPlan = handler((r) =>
  service.roadPlan(r.user, r.params.id, r.body.vehicleId),
);
exports.reposition = handler((r) =>
  service.reposition(r.user, r.params.id, r.body),
);
exports.release = handler((r) => service.release(r.user, r.params.id));

exports.acknowledge = handler((r) => service.acknowledge(r.user, r.params.id));
exports.finalize = handler((r) =>
  service.finalize(r.user, r.params.id, r.body),
);

exports.failDelivery = handler((r) =>
  service.failDelivery(r.user, r.params.id, r.body),
);

exports.analytics = handler((r) => service.analytics(r.user, r.query));

exports.reportFailure = handler((r) =>
  service.reportFailure(r.user, r.params.id, r.body),
);

exports.tripLocation = handler((r) => service.tripLocation(r.user, r.body));

exports.driverTipHistory = handler((r) =>
  service.driverTipHistory(r.user, r.query),
);
