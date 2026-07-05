# pi-omlx-integration

**Pi extension that bridges OMLX's ProcessMemoryEnforcer with Pi's context compaction.**

Displays real-time memory status in Pi's footer and auto-triggers context compaction when memory usage approaches OMLX hard limits.

![Pi + OMLX Integration](https://img.shields.io/badge/pi-1.0.0-blue) ![OMLX](https://img.shields.io/badge/omlx-compatible-green)

## Features

- **Live memory status** in Pi's footer bar (color-coded: safe → warning → critical)
- **Auto-compaction** triggered when memory hits 95% (configurable threshold)
- **Manual commands** to check memory or force compaction on demand
- **Zero overhead** when OMLX is not running — silently degrades
- **Environment-configurable** API URL and key

## Installation

### Quick install (recommended)

```bash
pi install git:github.com/leandrohrmonteiro/pi-omlx-integration
```

Pi will auto-discover and load the extension on every session. No further configuration needed.

### Try without installing

```bash
pi -e https://github.com/leandrohrmonteiro/pi-omlx-integration
```

Loads the extension for the current session only.

### Manual install

Place the extension in your global extensions directory:

```bash
mkdir -p ~/.pi/agent/extensions/pi-omlx-integration
cp index.js ~/.pi/agent/extensions/pi-omlx-integration/index.js
```

## Requirements

- **Pi** ≥ 1.0 (with extension support)
- **OMLX** running with `/api/status` endpoint available
- Environment variables (optional, see [Configuration](#configuration))

## Configuration

Override the OMLX API endpoint and key via environment variables:

```bash
# Required: set both before running pi
export OMLX_API="http://your-omlx-server:8000"
export OMLX_API_KEY="your-api-key"
pi
```

## Commands

| Command | Description |
|---------|-------------|
| `/omlx-memory` | Show current OMLX memory usage in terminal |
| `/omlx-compact-safely` | Check memory and trigger compaction if needed |

## How It Works

```
┌─────────────┐     /api/status      ┌──────────┐
│   Pi        │  ◄─────────────────  │  OMLX    │
│             │                      │          │
│ Footer UI   │   Memory stats       │ Process  │
│ + compaction│ ──────────────────►  │ Memory   │
│             │                      │ Enforcer │
└─────────────┘                      └──────────┘
```

The extension **observes** OMLX's memory management — it does not perform eviction or request abortion itself. Those are handled natively by OMLX's `ProcessMemoryEnforcer`.

What the extension adds:
1. **Visibility** — memory status displayed in Pi's footer bar
2. **Proactive compaction** — triggers Pi's context compaction before OMLX hits its hard limit, giving you more breathing room

### Memory Thresholds

| Level | Usage | Footer Display | Action |
|-------|-------|---------------|--------|
| Safe | < 75% | Cleared | None |
| Approach | 75–85% | `OMLX 80%` | None |
| Warning | 85–95% | `⚡ OMLX 90% (23.8GB/28GB)` | None |
| Critical | ≥ 95% | `⚠ OMLX 95% — Compacting!` | Auto-compaction triggered |

## Architecture

This extension is **separate from** both the OMLX core library and any specific OMLX project:

- **OMLX** (Python) — handles model loading, memory tracking, and eviction
- **This extension** (JavaScript) — a Pi-specific UI/UX layer that complements OMLX

The extension works with any system exposing a memory stats endpoint at `/api/status`, not just OMLX.

## Future Improvements (v1.x roadmap)

- [ ] Configurable thresholds via extension settings
- [ ] Support for multiple OMLX instances
- [ ] Memory trend graph in a Pi widget
- [ ] Custom notification sounds
- [ ] Integration with OMLX's model eviction events (when available)
- [ ] Per-model memory tracking breakdown

## Troubleshooting

**"OMLX not running or stats unavailable"**
- Ensure OMLX is running and the `/api/status` endpoint is accessible
- Check that `OMLX_API` points to the correct host and port
- Verify `OMLX_API_KEY` is valid

**Extension not loading**
- Confirm the extension is in `~/.pi/agent/extensions/pi-omlx-integration/index.js`
- Run `/reload` in Pi to reload extensions
- Check `pi list` for installed packages

## License

MIT — see [LICENSE](./LICENSE) for details.

## Contributing

Issues and pull requests welcome!

---

*Built for developers working with large language models who need visibility into memory usage without switching contexts.*
