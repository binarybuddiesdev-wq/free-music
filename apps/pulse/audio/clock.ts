/**
 * Read-only access to the audio that is playing, for things that follow it (the music-video picture). The engine
 * registers itself here; nothing outside the engine may control the element it returns.
 */
export const audioClock: { element: () => HTMLAudioElement | null } = { element: () => null }
