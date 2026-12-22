---
name: prototype
description: >-
  Turn HTML screen mockups into a prototype you can install on a phone's home
  screen and dogfood: brief and compare mockup variants, wrap the chosen screens
  in a home-screen web app shell, and publish over Tailscale (private), GitHub
  Pages, or Cloudflare Pages. Use when the user wants to try mockups on a real
  phone, asks for a PWA or dogfood build of a design, or reports that a
  home-screen web app looks blurred or cut off at the top on iOS.
---

# Prototype (mockups → phone)

Two stages. Skip stage 1 when the mockups already exist.

## Stage 1 — Make the mockups

Read [making-mockups.md](./references/making-mockups.md). In short:
1. Write down the screen list, the states of each screen, and the product rules the screens must obey.
2. Brief the mockup work as plain HTML files (one file per screen or one file in total), with no external scripts.
3. When a direction is open, ask for several variants on one page and let the user pick. Apply only the pick.

## Stage 2 — Put it on the phone

### 1. Look at the mockups

Find: the HTML files, whether they load files from a sibling folder (then use `--screens-dir` and `--only`), whether the mockup already scales itself to the window, the width they were drawn at, the selector of the element that draws the phone frame, any fake status bar or fake home indicator, the logo, and a square PNG icon.

### 2. Wrap

The source folder is never modified. Output goes to a separate folder.

```bash
node <skill-dir>/scripts/wrap.mjs --src <mockups> --out <out> --name "<App>" --target <tailscale|pages|cloudflare> \
  --logo <logo.svg> --icon <icon.png> --bg "<page background>" \
  --frame "<frame selector>" --design-width <px> --design-height <px> --hide "<fake status bar>" \
  --css "<fake home indicator>{visibility:hidden}"
```

- `--hide` removes an element from layout. Use it for a fake status bar: the real one takes its place.
- `--css` is for things that must stay in layout. A fake home indicator usually reserves the space above the real one, so make it invisible instead of removing it.
- `--design-height` is the mockup height minus whatever `--hide` removes.

- Several HTML files: a launcher page (`proto.html`) becomes the outer frame and each screen opens below a top bar that is drawn once. Pass `--screens-file` to control the list.
- One HTML file: no launcher; the top bar is added to that file.
- Re-run the same command after the mockups change.

Do not hand-edit the shell to "simplify" it. Each part exists because of an iOS behavior described in [ios-standalone-pitfalls.md](./references/ios-standalone-pitfalls.md). Read it before changing the top bar, the status bar tag, or the frame.

### 3. Publish — pick one

| Who needs to see it | Use | Guide |
| :-- | :-- | :-- |
| Only you, fast iteration | Tailscale | [deploy-tailscale.md](./references/deploy-tailscale.md) |
| Other people, by link | Cloudflare Pages | [deploy-cloudflare.md](./references/deploy-cloudflare.md) |
| Other people, and the repo is already on GitHub | GitHub Pages | [deploy-github-pages.md](./references/deploy-github-pages.md) |

If the user did not name one, ask whether anyone else needs to see it.

GitHub Pages and Cloudflare make the prototype **public**, and they publish everything in the output folder, including notes, PDFs, and rejected variants. Both deploy scripts are dry runs until `--yes`; the dry run lists what would be published. Narrow it with `--only` and `--exclude` when wrapping, show the user the dry-run output, and get a yes before publishing.

Status: the Tailscale path has been used end to end. The two deploy scripts have only been exercised as dry runs; treat the first real run as a test and report what happened.

### 4. Verify

Follow [verification-checklist.md](./references/verification-checklist.md). An iOS Simulator, with the page added to the home screen, checks layout, the top bar staying in place, and the back link. It does not check the top blur: only a real phone does. Say plainly which checks ran on a real phone, which ran in a simulator, and which did not run.
