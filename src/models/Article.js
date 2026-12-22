const mongoose = require('mongoose');

const articleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    slug: { type: String, required: true, unique: true },
    description: { type: String, required: true, trim: true, maxlength: 300 },
    coverImage: { type: String, default: '', trim: true },
    content: { type: String, required: true, maxlength: 200000 },
    category: { type: String, required: true, trim: true, maxlength: 40 },
    tags: [{ type: String, trim: true, maxlength: 30 }],
    accessLevel: { type: String, enum: ['free', 'premium'], default: 'free' },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

articleSchema.index({ status: 1, createdAt: -1 });
articleSchema.index({ status: 1, category: 1, createdAt: -1 });

module.exports = mongoose.model('Article', articleSchema);
