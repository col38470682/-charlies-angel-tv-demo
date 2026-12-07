// Prototype assumptions only. Monetary values are USD cents or whole HTG.
const packPricePolicies = {
  stripe: { prices: {100: 150, 250: 375, 500: 750}, collectionBps: 290, collectionFixed: 30, payoutBps: 400 },
  tranzak: { prices: {100: 200, 250: 500, 500: 1000}, collectionBps: 450, collectionFixed: 0, payoutBps: 350 }
};
const packReserveBps = 300;
const packMarginBps = 1000;
// Reference FX for the test scenario, not the rate used by a payment provider.
const packTestHtgPerUsd = 130.7568;
const creatorUsdCentsPerToken = 0.9;

function packPriceBreakdown(channel, tokens, price) {
  const policy = packPricePolicies[channel];
  const creatorCents = tokens * creatorUsdCentsPerToken;
  const creator = Math.ceil(channel === 'tranzak' ? creatorCents * packTestHtgPerUsd / 100 : creatorCents);
  const collectionFee = policy.collectionFixed + Math.ceil(price * policy.collectionBps / 10000);
  const payoutFee = Math.ceil(creator * policy.payoutBps / 10000);
  const reserve = Math.ceil(price * packReserveBps / 10000);
  const remaining = price - creator - collectionFee - payoutFee - reserve;
  return { creator, collectionFee, payoutFee, reserve, remaining, minimumMargin: Math.ceil(price * packMarginBps / 10000) };
}

function eligiblePackPrice(channel, tokens) {
  const { prices } = packPricePolicies[channel];
  if (!Number.isInteger(tokens) || !Object.hasOwn(prices, tokens)) return null;
  const price = prices[tokens];
  const { remaining, minimumMargin } = packPriceBreakdown(channel, tokens, price);
  return remaining >= minimumMargin ? price : null;
}

function eligiblePackPrices(channel) {
  return Object.fromEntries(Object.keys(packPricePolicies[channel].prices).map(Number)
    .map(tokens => [tokens, eligiblePackPrice(channel, tokens)]).filter(([, price]) => price !== null));
}
