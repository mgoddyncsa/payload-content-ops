import { describe, expect, it } from 'vitest'

import { fetchAlternateLinks } from '../../src/server/linkAlternate.js'

const page = (html: string) => (() => Promise.resolve(new Response(html))) as unknown as typeof fetch

describe('reading a linked page for its other languages', () => {
  it('finds hreflang links in any quoting and letter case, and decodes the address', async () => {
    const alternates = await fetchAlternateLinks('https://example.com/en/a', {
      fetchImpl: page(
        `<!doctype html><head><link rel="alternate" hreflang="fr_CA" href="/fr/a?x=1&amp;y=2">` +
          `<link rel=alternate hreflang=en href=/en/a><LINK REL="alternate" HREFLANG="x-default" HREF="/">` +
          `<link rel="stylesheet" href="/x.css">` +
          `<meta property="og:locale:alternate" content="de_DE" data-url="/de/a"></head>`,
      ),
    })
    expect([...alternates]).toEqual([
      ['fr-ca', 'https://example.com/fr/a?x=1&y=2'],
      ['en', 'https://example.com/en/a'],
      ['x-default', 'https://example.com/'],
      ['de-de', 'https://example.com/de/a'],
    ])
  })

  it('reads a very deeply nested page without failing', async () => {
    const depth = 2000
    const html =
      `<link rel="alternate" hreflang="fr" href="/fr">` + '<div>'.repeat(depth) + 'x' + '</div>'.repeat(depth)
    const alternates = await fetchAlternateLinks('https://example.com/', { fetchImpl: page(html) })
    expect(alternates.get('fr')).toBe('https://example.com/fr')
  })
})
