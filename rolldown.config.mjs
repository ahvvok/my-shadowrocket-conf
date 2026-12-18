import fs from "node:fs"
import path from "node:path"
import readline from "node:readline"
import {defineConfig} from "rolldown"

function shadowrocket({baseUrl, modules}) {
  const SRC_ROOT = "src"
  const SCRIPT_TAG = "Script"
  const SCRIPT_PATH_KEY = "script-path"

  async function* linesBy(input, by) {
    const lines = readline.createInterface({
      input: fs.createReadStream(input, { encoding: "utf-8" }),
      crlfDelay: Infinity
    })

    let tag = undefined
    for await (const line of lines) {
      const trimmed = line.trim()
      if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
        tag = trimmed.slice(1, -1)
      }

      if ("[" + tag + "]" === trimmed || !trimmed) {
        yield trimmed
        continue
      }

      yield by(tag, trimmed)
    }
  }

  const toSnippet = (line) => {
    const [name, remaining = ""] = line.split(/=(.*)/s)
    const items = remaining.split(",").map((item) => {
      return item.split("=").map((o) => o.trim())
    })
    return [name, Object.fromEntries(items)]
  }

  return {
    name: "rolldown-shadowrocket-plugin",
    async options(options) {
      const scripts = []
      for (const entry of modules) {
        const byScript = (tag, line) => {
          if (tag === SCRIPT_TAG) {
            const [, snippet] = toSnippet(line)
            const script = snippet[SCRIPT_PATH_KEY]
            if (script) {
              const ext = path.extname(script)
              const entryFilePath = path.resolve(entry)
              const entryFileDirname = path.dirname(entryFilePath)
              const scriptFilePath = path.resolve(entryFileDirname, script)
              const scriptFilePathWithoutExtname = scriptFilePath.slice(0, -ext.length)
              const name = path.relative(SRC_ROOT, scriptFilePathWithoutExtname).split(path.sep).join("/")
              scripts.push([name, path.resolve(entryFileDirname, script)])
            }
          }
          return line
        }

        for await (const _ of linesBy(entry, byScript)) {}
      }

      return {
        ...options,
        input: Object.fromEntries(scripts)
      }
    },
    async buildEnd() {
      // generate _headers
      const sources = [
        "/*sr",
        "  Content-Type: text/plain; charset=utf-8",
        "  X-Content-Type-Options: nosniff"
      ]
      this.emitFile({
        type: "asset",
        fileName: "_headers",
        source: sources.join("\r\n")
      })
    },
    async writeBundle(options) {
      const outDir = path.resolve(options.output?.dir ?? "dist")
      fs.mkdirSync(outDir, { recursive: true })
      for (const entry of modules) {
        const target = path.resolve(outDir, path.relative(SRC_ROOT, entry))
        const output = fs.createWriteStream(target, { encoding: "utf-8" })

        const byScript = (tag, line) => {
          if (tag !== SCRIPT_TAG || !baseUrl) {
            return line
          }

          const [name, snippet] = toSnippet(line)
          if (Object.hasOwn(snippet, SCRIPT_PATH_KEY)) {
            const script = snippet[SCRIPT_PATH_KEY]
            const entryFilePath = path.resolve(entry)
            const entryFileDirname = path.dirname(entryFilePath)
            const scriptFilePath = path.resolve(entryFileDirname, script)
            const scriptFileRelativePath = path.relative(SRC_ROOT, scriptFilePath)
            snippet[SCRIPT_PATH_KEY] = new URL(`/${scriptFileRelativePath}`, baseUrl).toString()
          }

          return [
            name.trim(),
            Object.entries(snippet).map((it) => it.join("=")).join(",")
          ].join("=")
        }
        for await (const line of linesBy(entry, byScript)) {
          output.write(line + "\n")
        }
        output.end()
      }
    },
  }
}

export default defineConfig({
  plugins: [
    shadowrocket({
      modules: [
        "./src/sr-modules/bilibili.sr"
      ],
      baseUrl: "https://my-shadowrocket-conf.jcey.dpdns.org",
    })
  ],
  resolve: {
    extensions: [".js", ".json"]
  },
  output: {
    dir: "dist",
    minify: true,
    cleanDir: true,
    format: "commonjs",
    codeSplitting: false,
    entryFileNames: "[name].js"
  },
})
