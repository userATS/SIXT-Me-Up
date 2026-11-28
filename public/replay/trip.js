export function rankOffers(offers, budget) {
  if (!Number.isFinite(budget) || budget <= 0) throw new Error('Enter a positive budget.');
  if (!Array.isArray(offers) || offers.some(offer => !offer || typeof offer.name !== 'string' ||
    !Number.isFinite(offer.total) || offer.total <= 0 || typeof offer.currency !== 'string')) {
    throw new Error('Provide an array of offers with name, numeric total and currency.');
  }
  return offers.filter(offer => offer.currency === 'EUR' && offer.total <= budget)
    .sort((a,b) => a.total-b.total);
}

export function routeStats(points) {
  let distance = 0, ascent = 0, hasElevation = true;
  const rad = Math.PI/180;
  for (let i=1;i<points.length;i++) {
    const a = points[i-1], b = points[i];
    const h = Math.sin((b.lat-a.lat)*rad/2)**2 +
      Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
    distance += 12742*Math.asin(Math.sqrt(Math.min(1,h)));
    if (a.ele === undefined || b.ele === undefined) hasElevation = false;
    else ascent += Math.max(0,b.ele-a.ele);
  }
  return {distance, ascent:hasElevation ? ascent : null};
}
