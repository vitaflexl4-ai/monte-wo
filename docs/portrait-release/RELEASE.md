# Full approval follow-through — new portrait release

The owner clarified “I confirmed everything.” Applied the supplied black-polo photograph to the main hero, the secondary personal portrait and personal sharing metadata, without another approval request. No facial retouching or synthetic image generation: standard resizing, cropping and a separate social-sharing canvas only. The 1122×1402 original is retained unchanged.

## Visible changes
- Responsive black-polo hero, 480 / 768 / 1122 px WebP variants (about 14 / 31 / 58 KB).
- Wide secondary headshot, 768×512 (~22 KB).
- Personal 1200×630 sharing image (~52 KB) showing the supplied portrait, Sony Alexis and official profile URL; used consistently in profile/Notebook and Person/Article image metadata.
- Hero positioning keeps the full hairline below desktop/mobile navigation. Desktop and mobile screenshots reviewed.

No biography, qualifications, family paragraph, alias policy, venture noindex policy or article content changed. No articles invented. Three Daily Wins and unrelated product/application outputs remain unchanged. Sony Holmes remains only Person.alternateName, never visible biography text.

## Validation
22 focused Node checks including six Python renderer tests passed. Sony profile browser suite passed eight layouts including desktop/mobile/landscape, original biography, decoded portraits, anchor/menu/keyboard/no-JS/reduced-motion and a new portrait-below-header assertion. Hosted identity verifier now checks current portrait references and every optimized image's exact deployed bytes.

Existing baseline-guarded publication is pinned to production 299630b379dbb1528eaa1a6cb9072d66a3c2e91a. Old portrait URLs are retained rather than breaking existing links; active references point to new filenames so old image caches need not be reused. Portrait builder: scripts/build_sony_portrait.py (Pillow; manual asset-generation helper, not required by normal site build).

## Remaining implementation work, not another approval request
A fresh read-only review of existing edge settings/rules and public browser navigation is running. It inspects redirects and challenge settings without disabling security or changing DNS. Cloudflare Pages `_redirects` does not support domain-level redirects (official documentation inspected); therefore no unsupported hostname rule was added to the public redirect file. A valid narrow edge correction requires actual zone access and inspection; failures of existing credential permissions will be reported rather than bypassed.

External analytics/webmaster/profile access still cannot be invented by approval: no private accounts were connected, no credentials requested in chat, no sameAs handles fabricated, and no ranking/indexing guarantee made.

Publication and diagnostic outcomes will be appended after verification.

Initial portrait publication run 46729700231 stopped before publication because the Cloudflare API returned a non-JSON upstream response. Production remained 299630b. GitHub rejected a direct rerun request; the guarded release is retriggered with the same baseline. All build/tests/local checks had passed; no gate is weakened.

The edge review confirmed existing active-zone read access. Following the owner's full approval, a dedicated guarded correction will attempt only a canonical-host rule on that existing zone: WWW or HTTP → HTTPS non-WWW, preserving paths and queries. It will not alter any WAF, bot, TLS or DNS setting. It preserves existing rules, checks for concurrent changes and fails if the existing credential lacks write permission or Cloudflare rejects it. Three mocked-network tests cover successful insertion/preservation, denied mutation, and a concurrent-change stop. This is separate from portrait deployment; no unsupported Pages `_redirects` syntax is used.
