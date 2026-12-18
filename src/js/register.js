// REGISTER — one record per external fact. state: 'stated' | 'absent' | 'unconfirmed'.
// Absent / unconfirmed records render inert. Nothing else in the codebase hardcodes these facts.
export const REGISTER = {
  ca:     { state: 'absent', value: null },
  x:      { state: 'absent', url: null },
  github: { state: 'absent', url: null },
  chain:  { state: 'stated', name: 'Solana', cluster: 'mainnet', rpc: 'https://solana-rpc.publicnode.com' },
  // Market follows this record only. CA state has no effect on it.
  market: {
    state: 'stated',
    boosts: 'https://api.dexscreener.com/token-boosts/top/v1',
    tokens: 'https://api.dexscreener.com/tokens/v1/solana/',
    ownDex: 'https://api.dexscreener.com/latest/dex/tokens/',
    ownPump: 'https://frontend-api.pump.fun/coins/',
    pairPage: 'https://dexscreener.com/solana/',
    pollMs: 60000,
    take: 10,
  },
};
