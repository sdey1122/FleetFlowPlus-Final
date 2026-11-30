// All monetary values are integer paise.
function walletSplit(total, balance) {
  if (![total,balance].every(Number.isSafeInteger) || total < 0 || balance < 0) throw new Error('Invalid wallet amounts');
  let walletUsed = Math.min(total,balance);
  // Razorpay requires at least INR 1 for a nonzero external order.
  if (total-walletUsed > 0 && total-walletUsed < 100) walletUsed = Math.max(0,total-100);
  return { walletUsed, gatewayDue: total-walletUsed };
}
const gatewayDue = o => o.gatewayDue ?? o.price.total;
function fuelTariff(distanceMeters, base=22) {
  const litres=distanceMeters/1000/12;
  const extraBands=Math.max(0,Math.ceil(litres/300)-1);
  return { fuelSurchargePercent:base+Math.min(6,extraBands)*5, referenceFuelLitres:Math.round(litres*100)/100 };
}
module.exports={walletSplit,gatewayDue,fuelTariff};
