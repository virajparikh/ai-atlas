"""The menu, footer and small shared pieces that every page uses. Change them here, then run scripts/build_all.sh."""
MENU = [("learn", "learn/", "Learn AI"), ("policy", "policy/", "AI Policy"), ("research", "research/", "Resources")]
SPARKLE = ('<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 4l1.8 5.2L17 11l-5.2 1.8L10 18l-1.8-5.2L3 11l5.2-1.8z"/>'
           '<path d="M18.5 2.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"/><path d="M18 14.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/></svg>')


def nav(prefix, section=""):
    """prefix is the path back to the site root ("" or "../"); section is the menu item to highlight."""
    links = "".join(f'<a href="{prefix}{href}"{" aria-current=" + chr(34) + "true" + chr(34) if key == section else ""}>{label}</a>'
                    for key, href, label in MENU)
    here = ' aria-current="page"' if section == "ask" else ""
    return (f'<nav class="site-nav" aria-label="Primary"><a class="brand" href="{prefix or "./"}" aria-label="AI Atlas home">AI <i>ATLAS</i></a>'
            f'<div class="links">{links}</div><a class="ask-icon" href="{prefix}ask/" aria-label="Ask Atlas, the AI assistant" title="Ask Atlas"{here}>{SPARKLE}</a></nav>')


def footer(prefix):
    return (f'<footer class="site-foot"><div><a class="brand" href="{prefix or "./"}">AI <i>ATLAS</i></a>'
            f'<div class="foot-links"><a href="{prefix}contents/">Contents and A–Z index</a><a href="{prefix}about/">About</a>'
            f'<a href="{prefix}ask/">Ask Atlas</a><a href="{prefix}changelog.html">What changed</a></div>'
            '<p>Independent educational research, not legal or investment advice. Dated stories are snapshots, not live feeds. '
            'Links lead to original documents or attributed reporting.</p></div></footer>')
