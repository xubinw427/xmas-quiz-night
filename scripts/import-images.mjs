// 把两个图片压缩包（或解压出来的文件夹）放进 public/images
// 用法：npm run images              默认在「下载」文件夹里找
//      npm run images -- <文件夹路径>
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

const src = resolve(process.argv[2] ?? join(homedir(), 'Downloads'))
const dest = resolve('public/images')
const NAMES = ['名胜图片', '电影海报']

if (!existsSync(src)) {
  console.error(`找不到文件夹：${src}`)
  process.exit(1)
}
mkdirSync(dest, { recursive: true })
const files = readdirSync(src)

for (const name of NAMES) {
  const zip = files.find((f) => f.normalize('NFC').endsWith('.zip') && f.normalize('NFC').includes(name))
  const dir = files.find((f) => f.normalize('NFC') === name)
  try {
    if (zip) {
      // macOS 和 Windows 10+ 自带的 tar 能解 zip；不行再试 unzip
      try {
        execFileSync('tar', ['-xf', join(src, zip), '-C', dest], { stdio: 'ignore' })
      } catch {
        execFileSync('unzip', ['-o', '-q', join(src, zip), '-d', dest], { stdio: 'inherit' })
      }
      console.log(`✓ 已解压 ${zip}`)
    } else if (dir) {
      cpSync(join(src, dir), join(dest, name), { recursive: true })
      console.log(`✓ 已复制 ${dir}/`)
    } else {
      console.warn(`✗ 在 ${src} 里没找到「${name}」的压缩包或文件夹`)
    }
  } catch (e) {
    console.error(`✗ 处理「${name}」失败：${e.message}`)
  }
}

const count = (n) => (existsSync(join(dest, n)) ? readdirSync(join(dest, n)).filter((f) => f.endsWith('.jpg')).length : 0)
console.log(`\npublic/images 里现在有：名胜图片 ${count('名胜图片')} 张，电影海报 ${count('电影海报')} 张`)
