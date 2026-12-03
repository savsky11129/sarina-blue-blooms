// A frame for the picture: it draws nothing of its own, so the picture
// underneath shows exactly as it is. The desktop app sizes a Shader's picture
// to fill the window, which a bare picture in the backdrop does not get.

import { picture, shader, vec4 } from 'claude-code/shader'

const clear = picture(() => vec4(0, 0, 0, 0))

export default shader({ fps: 30, passes: [clear] })
