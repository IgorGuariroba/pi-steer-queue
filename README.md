# pi-steer-queue

Type your next instruction while [pi](https://pi.dev) is still working, see it in a box, and choose how it reaches the agent:

![pi-steer-queue](https://raw.githubusercontent.com/IgorGuariroba/pi-steer-queue/main/docs/images/cover.png)

| You press | What happens |
|---|---|
| **Enter** (with text) | The instruction is added to the **steer queue** box. The current run is not affected. |
| **Enter** (empty editor) | **Steer**: the first instruction reaches the agent at the next safe point, after the current tool calls. Nothing in progress is cut off. |
| **Enter** (empty) again | **Interrupt**: the run stops and the instruction is sent right away. |
| **↑ / ↓** (empty editor) | Select a queued or steering instruction and edit it. **Enter** saves while preserving its queue state; an empty text removes it. **Esc** cancels the edit. |
| **Esc** (empty editor) | Cancels the first pending instruction without stopping the current run. If an interrupt has already been issued, removing its outgoing instruction cannot restart the run. |
| **Alt+↑** | Moves queued instructions back into the editor. |

**Queued**: the instruction waits in the box while the run continues.

![queued instruction](https://raw.githubusercontent.com/IgorGuariroba/pi-steer-queue/main/docs/images/queue.png)

**Steering**: after an empty Enter, the instruction is delivered when the current command finishes.

![steering instruction](https://raw.githubusercontent.com/IgorGuariroba/pi-steer-queue/main/docs/images/steering.png)

**Several queued**: each one becomes the next prompt, in order, when a run ends normally.

![several queued instructions](https://raw.githubusercontent.com/IgorGuariroba/pi-steer-queue/main/docs/images/queued.png)

- If you never promote an instruction, it stays in the queue. When the run ends normally, it becomes the next prompt. Several instructions are consumed one at a time, in order.
- After you stop the run with **Esc**, the queue pauses. Instructions stay in the box until you press Enter on an empty editor (sends the first one now) or until a later run ends normally.
- Known `/commands` still run immediately. Attached images travel with the instruction.
- Pending instructions are not saved when you quit or switch sessions.

## Queue hint language

Queue hints are English by default. Set the `language` field in `~/.pi/agent/extensions/steer-queue/config.json` to `auto` (follow the system locale) or `zh-CN`; the `PI_STEER_QUEUE_LANG` environment variable works the same way when the config file has no valid value.

```json
{
  "language": "zh-CN"
}
```

## Install

```bash
pi install npm:pi-steer-queue
# or
pi install git:github.com/IgorGuariroba/pi-steer-queue
```

## How it works

The extension keeps its own queue, because pi's native queue can't be read or edited from an extension. An instruction you promote to steering is handed to pi only at `turn_end`, right before pi polls for steering messages. This way an interrupt never delivers it twice. See [`docs/adr/0001`](docs/adr/0001-own-queue-handoff-at-turn-end.md) and [`GLOSSARY.md`](GLOSSARY.md).

## Develop

```bash
npm install
npm test          # vitest
npm run typecheck
pi -e ./extensions/steer-queue.ts
```

After cloning, `npm install` enables the local Git hooks (via the `prepare` script). To enable them by hand:

```bash
git config core.hooksPath .githooks
```

- `pre-commit`: blocks commits on `main`/`master`, unresolved conflict markers, new files above 500 KB (`git config hooks.maxFileKB <n>`; Git LFS files skipped) and secrets in staged changes (`gitleaks`, when installed).
- `pre-push`: blocks pushes to `main`/`master`, then runs `npm run typecheck` and `npm test`.

Protected branches default to `main master`; override with `git config hooks.protectedBranches "main release"`. Bypass on purpose with `ALLOW_MAIN=1` (or `--no-verify`, which skips every check). Disable the hooks with `git config --unset core.hooksPath`.

## License

MIT
