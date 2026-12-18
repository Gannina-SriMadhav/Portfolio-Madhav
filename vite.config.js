import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** Serves the /api/* Vercel functions during `npm run dev` so the admin login works locally too. */
function devApi(env) {
  return {
    name: 'dev-api',
    configureServer(server) {
      Object.assign(process.env, env)
      server.middlewares.use(async (req, res, next) => {
        const match = req.url && req.url.match(/^\/api\/(admin-login|admin-verify|turn)(\?|$)/)
        if (!match) return next()
        let raw = ''
        for await (const chunk of req) raw += chunk
        try { req.body = raw ? JSON.parse(raw) : {} } catch { req.body = {} }
        const mod = await server.ssrLoadModule(`/api/${match[1]}.js`)
        return mod.default(req, res)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), devApi(loadEnv(mode, process.cwd(), ''))],
}))
