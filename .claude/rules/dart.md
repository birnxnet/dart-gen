# Dart Quote Generator

An app for Dart Collective, a live music and DJ company for weddings and private
events. A non-technical team member enters event details, picks options, and gets
a client-ready PDF quote.

## Shape
- One self-contained `quote.html`: plain HTML, CSS and JavaScript, works offline
- PDF through the browser's print dialog
- Quotes save to and reopen from a file, so none depend on browser storage
- Several people share quotes through one synced folder (such as Google Drive or
  Dropbox) holding `quote.html` and the quote files. Save writes back to the open
  file and warns if someone else changed it. Direct saving needs Chrome or Edge
- All prices sit in the labeled `RATES` block at the top of `quote.html`, the only
  place the app reads prices. They came from the 2026 and 2027 tabs of
  `assets/Current Contract Pricing CA.xlsx`, by event year, ensemble, performers and
  pricing area. `null` marks a cell that is blank or looked like a typo in the Excel
  file, so the quote asks for a typed price
- Photos, logo and font are embedded at the bottom of `quote.html` as very long
  lines. Search or read by line range rather than reading the whole file

## Workflow
1. Enter client names, date, venue and city
2. Choose one or more ensemble options and their pricing area to show side by side
3. Add extras, travel, and any discount or custom line
4. Review the total for each option, then export the PDF

## Quote rules
- Every option lists lineup, set length, sound, travel, and what is not included
- A lineup size with no rate needs a manually entered price
- A saved quote keeps its original prices when rates change later
- After changing calculations, run `node --test quote.test.mjs`

## Look and voice
- `goal.pdf` is the target: the exported quote should look like it, page for page.
  Where it and the PowerPoint deck differ, `goal.pdf` wins
- Typeface is Surt, embedded from `assets/surt.zip`. Only Regular was supplied, so
  bold is thickened by the browser. It is licensed: keep `quote.html` inside the company
- Treat `goal.pdf`, the deck, `assets` and the photo folders as originals; work on copies
