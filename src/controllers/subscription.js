const env = require('../config/env');
const { getSubscription, isPremiumActive } = require('../services/access');
const { ApiError, send } = require('../utils/http');

const view = (sub) => ({
  plan: sub.plan,
  status: sub.status,
  startDate: sub.startDate,
  endDate: sub.endDate,
  isPremiumActive: isPremiumActive(sub),
  durationDays: env.premiumDays,
  simulated: true,
});

async function mine(req, res) {
  send(res, { subscription: view(await getSubscription(req.user._id)) });
}

async function upgrade(req, res) {
  const sub = await getSubscription(req.user._id);
  if (isPremiumActive(sub)) throw new ApiError(409, 'Premium is already active');
  const now = new Date();
  sub.set({
    plan: 'premium',
    status: 'active',
    startDate: now,
    endDate: new Date(now.getTime() + env.premiumDays * 24 * 60 * 60 * 1000),
  });
  await sub.save();
  send(res, { subscription: view(sub) }, 'Demo upgrade complete. No payment was taken.');
}

module.exports = { mine, upgrade };
