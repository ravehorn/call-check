# Call Check

[Try Call Check](https://ravehorn.github.io/call-check/) · An original example built with OpenAI Codex. Both phone numbers in the demonstration are fictional.

Open [index.html](index.html) in a browser. The single file works offline. No build, backend, calls, tracking or uploads are needed.

1. Choose **Before fix** and **After fix** to compare fictional phone links. Expand the HTML below the report to see the change.
2. Choose **Check your HTML** to paste a snippet or select saved HTML files. Input stays in the current page. The checker reads inert template contents and adds plain text to the report.
3. Choose **Print report** for a handover copy. Review it for any sensitive numbers and filenames before sharing.

The check compares static anchor text to `tel:` targets for common North American formats. It converts trailing phoneword letters to keypad digits and flags reused explicit accessible labels across distinct displayed numbers. It cannot determine visibility, compute a full accessibility tree, run site scripts, verify routing or ownership, or confirm that a call succeeds. Tracking numbers can differ intentionally. Manually review unsupported formats, extensions and non-text links.

The checker accepts up to ten UTF-8 files, 5 MB combined and 150 phone links per page. To test its comparison rules with Node.js, run `node --test rules.test.mjs` from this folder. No npm install is required.
