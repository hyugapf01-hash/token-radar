# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/hyugapf01-hash/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/hyugapf01-hash/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Launch Radar: every protocol in the sealed DefiLlama snapshot that records no token, ranked by an expected launch value — TVL priced at the market's global median market-cap/TVL, weighted by the launch odds of the protocol's category (its tokenization rate in the snapshot's own record). Every model term was fitted and tested held out twice (slug-hash halves, both directions) before it was kept: the launch odds pass (AUC 0.64/0.65); the category multiple, the 7-day momentum and longevity do not, so they price no value — the dashboard shows the tests, the integrity strip accounting for all 758 protocols, and a net-dollars-per-hour farm verdict for every row. The dashboard shows the board, a per-protocol detail view with the model's arithmetic, filters, the calibration table, and a concrete farm plan with costs and times for every row. Built by an AI agent for make.fun's "Build the best token launch radar" bounty, $1,325 in USDC.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=xj0pp6s9&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
