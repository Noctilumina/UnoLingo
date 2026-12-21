/** The add-on version from config.yaml, set at build time. */
declare const __APP_VERSION__: string

declare module '*.md?raw' {
  const text: string
  export default text
}
