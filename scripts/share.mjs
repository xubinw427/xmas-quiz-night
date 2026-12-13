// 生成一个别人能打开的 https 链接（手机用流量也行）
// 用法：npm run share          端口默认 4173，被占用时：PORT=4180 npm run share
// 做的事：打包 → 开 Cloudflare 临时隧道（免注册）→ 带着隧道地址启动预览服务器（含手机抢答接口）。
// 这个命令开着、电脑不睡眠，链接就有效；Ctrl+C 结束后链接失效。每次启动地址都会变。
import { spawn, spawnSync } from 'node:child_process'
import { Resolver } from 'node:dns/promises'
import { request } from 'node:https'

const PORT = Number(process.env.PORT) || 4173
const local = `http://localhost:${PORT}`

if (spawnSync('cloudflared', ['--version']).error) {
  console.error('没找到 cloudflared，先装一下：brew install cloudflared')
  process.exit(1)
}

const build = spawnSync('npm', ['run', 'build'], { stdio: 'inherit' })
if (build.status !== 0) process.exit(build.status ?? 1)

const children = []
const quit = (code = 0) => {
  for (const c of children) c.kill('SIGTERM')
  process.exit(code)
}
process.on('SIGINT', () => quit(0))
process.on('SIGTERM', () => quit(0))

// 1. 先开隧道拿到地址（预览服务器要用它放行这个域名、给二维码用）
console.log('\n正在开 Cloudflare 临时隧道…')
const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', local], { stdio: ['ignore', 'pipe', 'pipe'] })
children.push(tunnel)
const url = await new Promise((done, fail) => {
  let log = ''
  const onData = (buf) => {
    log = (log + buf).slice(-5000)
    const m = /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/.exec(log)
    if (m) done(m[0])
  }
  tunnel.stdout.on('data', onData)
  tunnel.stderr.on('data', onData)
  tunnel.on('exit', (code) => fail(new Error(`cloudflared 退出了（${code}）\n${log}`)))
  setTimeout(() => fail(new Error(`30 秒没拿到隧道地址\n${log}`)), 30_000)
}).catch((e) => {
  console.error(e.message)
  quit(1)
})
tunnel.on('exit', () => {
  console.error('\ncloudflared 断开了，链接已失效。')
  quit(1)
})
console.log(`\n链接：${url}\n先别打开，等下面提示“可以用了”（通常十几秒）。\n`)

// 2. 启动预览服务器
const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
  // 不接 stdin：免得显示 vite 的“press h + enter”快捷键提示
  stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...process.env, QUIZ_PUBLIC_URL: url },
})
children.push(preview)
preview.on('exit', (code) => {
  console.error(
    `\n预览服务器没起来（${code}），原因见上面的报错：` +
      `\n  - 已经有一个 npm run share 或 vite preview 在跑：先把它关掉（Ctrl+C）` +
      `\n  - 端口 ${PORT} 被别的程序占了：换个端口，PORT=4180 npm run share`,
  )
  quit(1)
})

// 3. 等公网能打开再告诉主持人（新隧道的域名要几秒到几十秒才生效）。
// 用公共 DNS 检查，不碰本机 / 路由器的 DNS：域名生效前去查一次，“查无此域名”会在本地网络里缓存一分钟，
// 这一分钟里同一个 Wi-Fi 下的手机也打不开。
const resolver = new Resolver()
resolver.setServers(['1.1.1.1', '8.8.8.8'])
const lookup = (host, opts, cb) => {
  resolver.resolve4(host).then(
    (ips) => (opts.all ? cb(null, ips.map((address) => ({ address, family: 4 }))) : cb(null, ips[0], 4)),
    (err) => cb(err),
  )
}
const reachable = (target) =>
  new Promise((done) => {
    const req = request(`${target}/api/info`, { lookup, timeout: 5000 }, (res) => {
      res.resume()
      done(res.statusCode === 200)
    })
    req.on('timeout', () => req.destroy())
    req.on('error', () => done(false))
    req.end()
  })
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
await wait(3000)
const deadline = Date.now() + 90_000
let ready = false
while (Date.now() < deadline && !(ready = await reachable(url))) await wait(3000)

console.log(`
  ────────────────────────────────────────────────────────
  ${ready ? '链接可以用了' : '链接还没生效，再等一会儿试试'}（手机用流量也能打开）：

    ${url}

  主持人在这台电脑上打开（快）：${local}
  手机抢答：大屏进「手机抢答」页，二维码就是上面这个链接

  链接只在这个命令开着时有效，Ctrl+C 结束。
  知道链接的人都能打开，别发到公开的地方（海报有版权）。
  ────────────────────────────────────────────────────────
`)
