import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import type { Flower } from '../types'
import { makeColors } from './make-colors.js'
import { buildScene, flowerCount } from './scene.js'

const SCENE = 'sarina-blue-blooms'

// Pale sky paper, deep blue ink.
const { theme, problems } = makeColors({
  label: 'Sarina Blue Blooms',
  only: 'light',
  roles: { accent: '#2563c9', danger: '#c0392b', success: '#3f8a5a', warning: '#b7791f', pro: '#6b46c1' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#e4f0fd',
        'surface-1': '#eef6fe',
        'surface-2': '#f7fbff',
        'surface-3': '#f7fbff',
        'text-primary': '#0f2747',
        'text-secondary': '#24446b',
        'text-muted': '#46627f',
      },
    },
  },
})

const LOOK: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'light',
  backdrop: { scene: SCENE, glass: { blur: 0, opacity: 0.3 } },
}

// The flowers of this chat: one per seed, each born at a time. Kept per session.
const flowers = atom({ plugin: 'sarina-blue-blooms', key: 'flowers' } as const, [] as Flower[], {
  shape: 'flowers-1',
})

const newSeed = () => Math.floor(Math.random() * 2 ** 31)

// Grow or shrink the flowers to match how full the context window is.
// Flowers added at the start are spread along their paths, so the screen is never
// empty; ones added later are born a few seconds apart and drift in from off screen.
async function settle($: EngineInterface, isFirst: boolean) {
  const { context } = await $.session.usage()
  const want = flowerCount(context.percent)
  const now = await $.clock.now()
  await update($, flowers, (list: readonly Flower[]) => {
    if (list.length === want) return list
    if (list.length > want) return list.slice(0, want)
    const added: Flower[] = []
    for (let k = list.length; k < want; k++) {
      const born = isFirst || list.length === 0 ? now - Math.random() * 1_800_000 : now + (k - list.length) * 9000
      added.push({ seed: newSeed(), born })
    }
    return [...list, ...added]
  })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) $.ui.toast(unpainted)

    const set = await $.theme.set(LOOK)
    if (!set.isDrawn) $.ui.status(set.reason)

    const list = await read($, flowers)
    await settle($, list.length === 0)

    return next(e)
  })

  // After each turn the context has grown (or been compacted): match it.
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    await settle($, false)
    return done
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    if (e.props.scene !== SCENE) return next(e)

    const { Shader, Svg } = $.ui.resolve(e)
    const list = await read($, flowers)
    const now = await $.clock.now()

    return (
      <Shader module="./frame.ts">
        <Svg
          source={buildScene(list, now)}
          alt="A sky-blue background fading to white, with blue and cyan flowers of many sizes drifting slowly across it, small white petals, and cream daisies with sage leaves in the top corners"
        />
      </Shader>
    )
  })
}
