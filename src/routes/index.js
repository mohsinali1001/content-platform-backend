const router = require('express').Router();
const auth = require('../controllers/auth');
const articles = require('../controllers/articles');
const admin = require('../controllers/admin');
const subscription = require('../controllers/subscription');
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');

router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.get('/auth/me', requireAuth, auth.me);

router.get('/articles', articles.list);
router.get('/articles/categories', articles.categories);
router.get('/articles/:slug', optionalAuth, articles.detail);

const adminOnly = [requireAuth, requireRole('admin')];
router.get('/admin/articles', adminOnly, admin.list);
router.post('/admin/articles', adminOnly, admin.create);
router.get('/admin/articles/:id', adminOnly, admin.get);
router.put('/admin/articles/:id', adminOnly, admin.update);
router.delete('/admin/articles/:id', adminOnly, admin.remove);
router.patch('/admin/articles/:id/status', adminOnly, admin.setStatus);

const readerOnly = [requireAuth, requireRole('reader')];
router.get('/subscription/me', readerOnly, subscription.mine);
router.post('/subscription/upgrade', readerOnly, subscription.upgrade);

module.exports = router;
