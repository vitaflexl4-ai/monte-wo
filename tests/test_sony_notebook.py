"""Synthetic renderer fixtures only: never published or represented as Sony's writing."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from sony_notebook import validate, render_article, render_archive, build_notebook


def fixture(slug='test-one', when='2025-01-01'):
    return dict(category='Faith, Scripture & Wisdom',slug=slug, date=when, title='Synthetic renderer test <title>', summary='Test-only summary', status='published', approved=True, sources=[dict(title='Test source', url='https://example.org/research')], sections=[dict(kind='reflection', heading='Test reflection', paragraphs=['<script>alert(1)</script>']), dict(kind='research', heading='Test research', paragraphs=['Test-only research placeholder.'], citations=[1]), dict(kind='biblical-interpretation', heading='Test interpretation', scripture='Test reference and translation', paragraphs=['Test-only interpretation.'])])


class NotebookTests(unittest.TestCase):
    def test_empty_archive_is_honest(self):
        manifest = Path(__file__).resolve().parents[1]/'content/sony/open-notebook/articles.json'
        self.assertEqual(json.loads(manifest.read_text()), [])
        result = render_archive([])
        self.assertIn('No articles have been published yet.', result)
        self.assertNotIn('<time', result)
        self.assertNotIn('VitaFlex Business Group', result)

    def test_drafts_never_exposed(self):
        self.assertEqual(validate([dict(status='draft', title='PRIVATE TEST')]), [])
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp)/'entries.json'
            source.write_text('[{"status":"draft","title":"PRIVATE TEST"}]')
            out = Path(tmp)/'out'
            build_notebook(out, source)
            self.assertNotIn('PRIVATE TEST', (out/'index.html').read_text())
            self.assertEqual(list(out.iterdir()), [out/'index.html'])

    def test_all_unpublished_workflow_states_stay_private(self):
        for state in ['draft','in-review','approved','archived']:
            self.assertEqual(validate([dict(status=state, title='PRIVATE TEST '+state)]), [])
        a=fixture(); a['category']='Unapproved category'
        with self.assertRaises(ValueError):validate([a])
        a=fixture(); a['slug']='admin'
        with self.assertRaises(ValueError):validate([a])

    def test_render_and_neighbors(self):
        articles = validate([fixture(), fixture('test-two', '2025-02-01'), fixture('test-three', '2025-03-01')])
        doc = render_article(articles[1], articles)
        for value in ['Older article', 'Newer article', 'test-one/', 'test-three/', 'datetime="2025-02-01"', 'By Sony Alexis', 'Personal reflection', 'Researched information', 'Biblical interpretation', 'href="#source-1"', 'id="source-1"', 'https://example.org/research']:
            self.assertIn(value, doc)
        self.assertIn('&lt;script&gt;', doc)
        self.assertNotIn('<script>', doc)
        self.assertEqual(doc.count('<h1'), 1)
        self.assertNotIn('Newer article', render_article(articles[0], articles))
        self.assertNotIn('Older article', render_article(articles[-1], articles))

    def test_reject_invalid_publication(self):
        for field, value in [('approved', False), ('date', '2999-01-01'), ('date', '2025-02-30'), ('slug', '../escape'), ('title', '')]:
            a = fixture(); a[field] = value
            with self.subTest(field=field), self.assertRaises((ValueError, KeyError)):
                validate([a])
        with self.assertRaises(ValueError): validate([fixture(), fixture('another', '2025-01-02')])
        with self.assertRaises(ValueError): validate([fixture(), fixture('test-one', '2025-02-01')])
        a = fixture(); a['sections'][1]['citations'] = []
        with self.assertRaises(ValueError): validate([a])
        a = fixture(); a['sections'][1]['citations'] = [2]
        with self.assertRaises(ValueError): validate([a])
        a = fixture(); a['sources'][0]['url'] = 'javascript:alert(1)'
        with self.assertRaises(ValueError): validate([a])
        a = fixture(); del a['sections'][2]['scripture']
        with self.assertRaises(ValueError): validate([a])

    def test_article_dates_and_schema_are_honest(self):
        a = fixture()
        for value in ['2024-12-31', '2999-01-01', '2025-02-30']:
            a['dateModified'] = value
            with self.assertRaises(ValueError): validate([a])
        a['dateModified'] = '2025-01-02'
        validate([a])
        from identity_seo import notebook_graph
        graph = notebook_graph('/sony/open-notebook/test-one/', a['title'], a['summary'], a)
        node = next(n for n in graph['@graph'] if n['@type'] == 'BlogPosting')
        self.assertEqual(node['datePublished'], '2025-01-01')
        self.assertEqual(node['dateModified'], '2025-01-02')
        self.assertEqual(node['citation'][0]['url'], 'https://example.org/research')
        del a['dateModified']
        node = next(n for n in notebook_graph('/sony/open-notebook/test-one/', a['title'], a['summary'], a)['@graph'] if n['@type'] == 'BlogPosting')
        self.assertNotIn('dateModified', node)

    def test_builds_real_routes_in_temp_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp)/'manifest.json'
            source.write_text(json.dumps([fixture()]))
            out = Path(tmp)/'publication'
            build_notebook(out, source)
            self.assertTrue((out/'test-one/index.html').exists())
            self.assertIn('/sony/open-notebook/test-one/', (out/'index.html').read_text())
            source.write_text('[]')
            with self.assertRaises(ValueError): build_notebook(out, source)

if __name__ == '__main__': unittest.main()
