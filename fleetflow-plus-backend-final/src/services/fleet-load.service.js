const rules = require('./fleet-rules.service');
const same = (a,b) => String(a) === String(b);
const staged = o => ['driver_assigned','picked_up'].includes(o.status);
const weight = o => Math.max(o.shipment.weight, o.operations?.inspection?.weight || 0);
function canLoad(vehicle, orders, next) {
    if (!orders.length) return !vehicle.activeOrder;
    return !!vehicle.activeOrder && orders.every(o => staged(o) && same(o.driver,orders[0].driver) && same(o.dispatcher,next.dispatcher || orders[0].dispatcher) && rules.distanceKm(o.shipment.pickup,next.shipment.pickup) <= .2);
}
function payload(orders,next) { return [...orders,next].reduce((sum,o)=>sum+weight(o),0); }
// Conservative hub-and-spoke planning: return to the common pickup between deliveries.
// This is an estimate, not a route-optimized itinerary or a live fuel reading.
function loadDistance(orders,next,deadheadKm) {
    return deadheadKm + orders.reduce((n,o)=>n+2*(o.route.distance/1000),0) + next.route.distance/1000;
}
function releaseAnchor(vehicle, remaining) { vehicle.activeOrder = remaining.length ? remaining[0]._id : null; }
module.exports={same,staged,weight,canLoad,payload,loadDistance,releaseAnchor};
