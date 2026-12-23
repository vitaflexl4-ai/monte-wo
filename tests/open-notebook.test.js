import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const read = p => readFileSync(p, 'utf8');
test('Open Notebook: exact owner-provided education paragraph is a distinct non-academic subsection', () => {
  const data = JSON.parse(read('content/group/founder.json'));
  const sub = data.chapters.find(c => c.id === 'learning').subsections;
  assert.deepEqual(sub, [{title:'Continuing Education & Personal Development', paragraphs:['Beyond formal education, I have also participated in leadership and personal-development programs through Landmark Worldwide, including the Landmark Forum. These experiences have contributed to my continuing interest in communication, self-awareness, personal responsibility, and understanding people.']}]);
  assert.ok(read('public/sony/index.html').includes('<h4>Continuing Education &amp; Personal Development</h4>'));
  assert.ok(read('public/sony/index.html').includes(sub[0].paragraphs[0]));
});
test('Open Notebook: empty archive, personal editorial philosophy and all topics, no fabricated issues or dates', () => {
  const doc = read('public/sony/open-notebook/index.html');
  for (const text of ['THE OPEN', 'NOTEBOOK', 'Monthly reflections on the pursuit of understanding.', 'Not writing because I know everything, but because I believe there is always something worth learning.', 'No articles have been published yet.', 'Faith, Scripture, and wisdom.', 'Leadership and human nature.', 'Business and entrepreneurship.', 'Fitness and personal discipline.', 'Technology and artificial intelligence.', 'Books, research, and intellectual development.', 'not an expert-advice platform', 'My opinions are not established facts.']) assert.ok(doc.includes(text), text);
  assert.doesNotMatch(doc, /<time|VitaFlex Business Group|<form|newsletter/);
  assert.deepEqual([...doc.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m=>m[1]),['/sony/notebook-archive.js']);
  assert.match(doc, /id="archive"/);
  assert.match(doc, /href="\/sony\/"/);
  assert.match(read('public/sony/index.html'), /href="\/sony\/open-notebook\/"/);
  assert.deepEqual(JSON.parse(read('content/sony/open-notebook/articles.json')), []);
});
test('Open Notebook: Python renderer, approval, citations, date, draft, navigation and safe-output tests', () => {
  execFileSync('python3', ['tests/test_sony_notebook.py'], {stdio:'pipe'});
});
test('Open Notebook: hosted preservation checker includes exact approved education text and rejects omissions', async () => {
  const {assertSonyBiography} = await import('../scripts/personal-preservation.mjs');
  const doc = read('public/sony/index.html');
  assert.equal(assertSonyBiography(doc), true);
  const paragraph = JSON.parse(read('content/group/founder.json')).chapters.find(c=>c.id==='learning').subsections[0].paragraphs[0];
  assert.throws(()=>assertSonyBiography(doc.replace(paragraph, '')), /Every approved paragraph/);
});
