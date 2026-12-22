// Adds demo articles and readers. Safe to run again: existing records are skipped.
require('dotenv').config({ quiet: true });
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('../src/config/env');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');
const Article = require('../src/models/Article');
const Subscription = require('../src/models/Subscription');

const DAY = 24 * 60 * 60 * 1000;

// [title, category, access, status, description, tags, idea, steps]
const ARTICLES = [
  ['Getting Started with React Components', 'Programming', 'free', 'published', 'Build your first reusable pieces of user interface.', ['react', 'javascript'], 'A component is a function that returns what should appear on screen.', ['Split the page into small parts', 'Pass data down with props', 'Keep state close to where it is used']],
  ['Designing REST APIs People Enjoy Using', 'Programming', 'premium', 'published', 'Naming, status codes and errors that make sense.', ['api', 'express'], 'A good API is predictable: once you learn one route, you can guess the others.', ['Name routes after things, not actions', 'Return the right status code', 'Use one error format everywhere']],
  ['MongoDB Schema Design for Beginners', 'Databases', 'free', 'published', 'When to embed data and when to reference it.', ['mongodb', 'mongoose'], 'Design your documents around the questions your application asks most often.', ['List your common queries', 'Embed data that is read together', 'Reference data that grows without limit']],
  ['Database Indexes Explained Simply', 'Databases', 'premium', 'published', 'Why one line can make a slow query fast.', ['indexes', 'performance'], 'An index works like the one in a book: you jump to the page without reading them all.', ['Find the slow query', 'Index the fields you filter and sort by', 'Measure again afterwards']],
  ['A Calm Study Plan for Exam Week', 'Study', 'free', 'published', 'Short sessions, real breaks and enough sleep.', ['students', 'habits'], 'A plan you can actually follow beats a perfect plan you abandon on day two.', ['List every topic', 'Start with the hardest one', 'Test yourself instead of rereading']],
  ['Writing Clear Project Reports', 'Study', 'premium', 'published', 'Help your reader find the result in the first minute.', ['writing', 'reports'], 'Say what you built and whether it works before explaining how.', ['Lead with the result', 'Show one diagram', 'State the limitations honestly']],
  ['Typography Basics for Developers', 'Design', 'free', 'published', 'Small changes that make text easier to read.', ['design', 'css'], 'Readable text comes from comfortable line length, spacing and contrast.', ['Keep lines short', 'Increase the line height', 'Use only two typefaces']],
  ['Designing Accessible Forms', 'Design', 'premium', 'published', 'Labels, errors and keyboard support done properly.', ['accessibility', 'ux'], 'A form is only finished when everyone can complete it.', ['Give every field a visible label', 'Explain how to fix each error', 'Test with the keyboard alone']],
  ['Deploying a Node Application', 'Programming', 'free', 'draft', 'A draft that only the admin can see.', ['node'], 'Deployment moves your configuration from your laptop to a server.', ['Set environment variables', 'Use HTTPS', 'Read the logs']],
];

const body = (idea, steps) => `## The main idea

${idea}

This article walks through the idea with a short example you can try yourself. Read it once, then apply one step to your own project.

## Three steps

${steps.map((step, i) => `${i + 1}. **${step}.**`).join('\n')}

## A closer look

> Start small, check that it works, then improve it.

| Stage | What to do |
|---|---|
${steps.map((step, i) => `| ${i + 1} | ${step} |`).join('\n')}

\`\`\`js
const steps = ${JSON.stringify(steps.length)};
console.log(\`Finished all \${steps} steps\`);
\`\`\`

## Wrapping up

Pick the first step, **${steps[0].toLowerCase()}**, and try it today. You will learn more from one small attempt than from reading about it again.
`;

const slugify = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function seed() {
  const password = process.env.DEMO_PASSWORD || '';
  if (password.length < 8) throw new Error('Add DEMO_PASSWORD (8 or more characters) to .env');
  await connectDB();
  const admin = await User.findOne({ role: 'admin' });
  if (!admin) throw new Error('No admin found. Run "npm run seed:admin" first.');

  let added = 0;
  for (const [index, [title, category, accessLevel, status, description, tags, idea, steps]] of ARTICLES.entries()) {
    const slug = slugify(title);
    if (await Article.exists({ slug })) continue;
    const date = new Date(Date.now() - index * 3 * DAY);
    await Article.create({
      title, slug, category, accessLevel, status, description, tags,
      content: body(idea, steps),
      coverImage: `https://picsum.photos/seed/${slug}/1200/600`,
      author: admin._id,
      createdAt: date,
      updatedAt: date,
    });
    added += 1;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const readers = [
    ['Ayesha (free)', 'free.reader@example.com', { plan: 'free', status: 'active', endDate: null }],
    ['Bilal (premium)', 'premium.reader@example.com', { plan: 'premium', status: 'active', endDate: new Date(Date.now() + env.premiumDays * DAY) }],
    ['Hamza (expired)', 'expired.reader@example.com', { plan: 'premium', status: 'expired', endDate: new Date(Date.now() - DAY) }],
  ];
  for (const [name, email, subscription] of readers) {
    if (await User.exists({ email })) continue;
    const user = await User.create({ name, email, passwordHash, role: 'reader' });
    await Subscription.create({ user: user._id, ...subscription });
    console.log(`Reader added: ${email}`);
  }
  console.log(`Articles added: ${added}`);
}

seed()
  .catch((error) => {
    console.error('Demo seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());