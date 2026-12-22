# Publish over Tailscale

Private to the user's tailnet. The server runs on this machine, so the prototype is unreachable when the machine sleeps.

```bash
node <skill-dir>/scripts/wrap.mjs --src <mockups> --out <out> --target tailscale ...
node <skill-dir>/scripts/serve.mjs --root <out> --tailscale --port 8788 --detach
```

- `--detach` prints the process id, the address, and the log file. Without it the server stops when the command ends.
- After starting, request the address in a **separate** command to confirm the server is still alive.
- The address is plain HTTP. Service workers and offline use do not work over HTTP; the prototype still installs to the home screen.
- To stop it, end the printed process id.
- Tell the user the address, and that the phone must be on the same tailnet.
