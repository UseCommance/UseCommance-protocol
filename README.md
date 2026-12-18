# Commance

**Machine intelligence you can inspect, anchored to Solana.**

[![Live site](https://img.shields.io/badge/live-commance.xyz-fb9600?style=flat-square)](https://commance.xyz)
![Chain](https://img.shields.io/badge/chain-Solana-fcc703?style=flat-square)

| | |
|---|---|
| Chain | Solana mainnet |
| Contract address (CA) | `not stated yet` |
| Site | https://commance.xyz |

## Overview

Commance is an AI system with nothing hidden: weights, source code and design notes are meant to be anchored to Solana so any copy can be compared against ledger state. This repository holds the public site, which also carries a live Solana market board.

## Features

- Contract slot pinned to the top of the page, full address, click to copy. Inert until a contract address is stated.
- Live market board: the ten most boosted Solana tokens from DexScreener, refreshed every minute, paused while the tab is hidden, with exponential backoff on failure.
- Own-token row pinned first. Placeholder with the brand logo until the contract address is stated; then DexScreener and pump.fun are queried in parallel.
- Address checker that compares any pasted address to the register without blanket-rejecting `0x` strings.
- Motion: spring-physics reveals, hero parallax, spotlight hover, scroll progress. All of it switches off under `prefers-reduced-motion`.

## Links

- Website: https://commance.xyz
- X: not stated yet
- GitHub: not stated yet

## Development

```sh
npm install        # only needed for the asset script
npm run build      # writes dist/ and runs the gate suite
npm run serve      # serves dist/ on http://localhost:4173
```

Every external fact lives in one record in `src/js/register.js`. Setting a record to `stated` is the only change needed to light up its slot. Colour literals live in `src/styles/tokens.css` only.

## License

MIT. See [LICENSE](LICENSE).
