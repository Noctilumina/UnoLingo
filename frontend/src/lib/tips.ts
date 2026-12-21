import raw from './tips.txt?raw'

export const tips: string[] = raw
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line.length > 0 && !line.startsWith('#'))

export const randomTip = () => tips[Math.floor(Math.random() * tips.length)]
