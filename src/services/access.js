const Subscription = require('../models/Subscription');

const isPremiumActive = (sub, now = new Date()) =>
  Boolean(sub && sub.plan === 'premium' && sub.status === 'active' && sub.endDate && sub.endDate > now);

// Returns the reader's subscription, creating the free default and recording expiry.
async function getSubscription(userId) {
  const sub = await Subscription.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId } },
    { upsert: true, returnDocument: 'after' },
  );
  if (sub.plan === 'premium' && sub.status === 'active' && !isPremiumActive(sub)) {
    sub.status = 'expired';
    await sub.save();
  }
  return sub;
}

async function canReadPremium(user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return isPremiumActive(await getSubscription(user._id));
}

// Whole Markdown blocks from the start: at most 600 characters and never over a third.
function makePreview(content) {
  const source = content.replace(/\r\n/g, '\n').trim();
  const limit = Math.min(600, Math.floor(source.length / 3));
  let preview = '';
  for (const block of source.split(/\n\s*\n/)) {
    const next = preview ? `${preview}\n\n${block}` : block;
    if (next.length > limit) break;
    preview = next;
  }
  // First block alone is too long: cut it at a word boundary.
  return preview || `${source.slice(0, limit).replace(/\s+\S*$/, '')}…`;
}

module.exports = { isPremiumActive, getSubscription, canReadPremium, makePreview };
