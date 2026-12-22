const Article = require('../models/Article');
const { canReadPremium, makePreview } = require('../services/access');
const { ApiError, send, text } = require('../utils/http');

async function paginate(filter, query) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 9, 1), 50);
  const [items, total] = await Promise.all([
    Article.find(filter)
      .select('-content') // listings never carry article bodies
      .populate('author', 'name')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Article.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function list(req, res) {
  const filter = { status: 'published' };
  const search = text(req.query.search).slice(0, 100);
  const category = text(req.query.category);
  if (search) {
    const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: pattern }, { description: pattern }];
  }
  if (category) filter.category = category;
  send(res, await paginate(filter, req.query));
}

async function categories(req, res) {
  const names = await Article.distinct('category', { status: 'published' });
  send(res, { categories: names.sort() });
}

async function detail(req, res) {
  const found = await Article.findOne({ slug: req.params.slug, status: 'published' }).populate('author', 'name');
  if (!found) throw new ApiError(404, 'Article not found');
  const article = found.toObject();
  article.locked = article.accessLevel === 'premium' && !(await canReadPremium(req.user));
  if (article.locked) {
    article.content = makePreview(article.content);
    article.lockReason = req.user ? 'subscription_required' : 'login_required';
  }
  send(res, { article });
}

module.exports = { list, categories, detail, paginate };
