export type Flower = { seed: number; born: number }

declare module 'claude-code' {
  interface PluginState {
    'sarina-blue-blooms': { flowers: Shaped<Flower[]> }
  }
}
