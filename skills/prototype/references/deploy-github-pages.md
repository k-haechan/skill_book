# Publish to GitHub Pages

Public: anyone with the address can open it. Get the user's yes before running with `--yes`.

```bash
node <skill-dir>/scripts/wrap.mjs --src <mockups> --out <out> --target pages ...
node <skill-dir>/scripts/deploy-pages.mjs --dir <out> --repo <owner/name>          # dry run: prints the plan
node <skill-dir>/scripts/deploy-pages.mjs --dir <out> --repo <owner/name> --yes    # publish
```

- Publishes to the `gh-pages` branch of the mockup repository, into the `prototype/` folder (`--dest`). Other content on the branch is kept. It never force-pushes.
- The address is `https://<owner>.github.io/<name>/prototype/`. The first publish can take a minute or two to appear.
- The site lives under a sub-path, so the wrap writes a relative `start_url` and `scope`. Mockups must reference their own files with relative paths.
- Custom response headers are not available. Phones may show an old screen for a few minutes; the shell files carry a new version on every wrap.
- **Not yet run for real.** Only the dry run is tested.
- Pushes over HTTPS, so `git` must already have credentials for the repository (for example through `gh auth setup-git`). Needs the `gh` CLI to turn Pages on. Pages on a private repository depends on the account plan; if enabling Pages fails, say so and offer Cloudflare.
