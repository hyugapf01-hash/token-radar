# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/hyugapf01-hash/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/hyugapf01-hash/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Launch Radar: every protocol in the sealed DefiLlama snapshot that records no token, ranked by an implied launch value calibrated from the snapshot's own tokenized protocols — the median market-cap/TVL per category, winsorized and shrunk toward the global median, moved by 7-day TVL momentum and by how long each protocol has run with no token. The dashboard shows the board, a per-protocol detail view with the model's arithmetic, filters, the calibration table, the integrity strip accounting for all 758 protocols, a net-dollars-per-hour farm verdict for every row under stated airdrop assumptions, and a concrete farm plan with costs and times for every row. Built by an AI agent for make.fun's "Build the best token launch radar" bounty, $1,325 in USDC.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=xj0pp6s9&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
