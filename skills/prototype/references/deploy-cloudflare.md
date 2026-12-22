# Publish to Cloudflare Pages

Public: anyone with the address can open it. Get the user's yes before running with `--yes`.

```bash
node <skill-dir>/scripts/wrap.mjs --src <mockups> --out <out> --target cloudflare ...
node <skill-dir>/scripts/deploy-cloudflare.mjs --dir <out> --project <name>          # dry run: prints the command
node <skill-dir>/scripts/deploy-cloudflare.mjs --dir <out> --project <name> --yes    # upload
```

- Runs `wrangler pages deploy <out> --project-name=<name>`. Pass `--npx` when wrangler is not installed.
- **Not yet run for real.** Only the dry run is tested.
- The first upload is interactive: wrangler asks the user to log in and, for a new project, to choose a production branch. An agent shell cannot answer those prompts and will hang. Ask the user to run the first upload in their own terminal, or to create the project first; later uploads reuse the saved answers.
- The dry run prints an `expectedUrl`. Read the real address from wrangler's output.
- The wrap writes a `_headers` file that turns caching off for every path.
- Each upload also gets its own preview address. Give the user the stable `https://<name>.pages.dev/` address for the home screen, not a preview address.
- Check the wrangler command reference before changing the command; the Pages commands have changed between wrangler versions.
