/**
 * 用假的 wx / Page 在 Node 里跑小程序页面逻辑，接口打到真实后端。
 * 同时检查每个 wxml 绑定的事件在页面里确实存在。不能替代开发者工具和真机。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const root = path.resolve('../wechat-miniapp')
const require = createRequire(path.join(root, 'app.js'))

export async function miniappFlow(baseUrl) {
  const storage = new Map()
  const navigations = []
  const toasts = []
  const app = { globalData: { inviterId: '' } }
  let loginSeq = 0

  globalThis.getApp = () => app
  globalThis.wx = {
    getStorageSync: (k) => storage.get(k) ?? '',
    setStorageSync: (k, v) => storage.set(k, v),
    removeStorageSync: (k) => storage.delete(k),
    login: ({ success }) => success({ code: `mp${(loginSeq += 1)}` }),
    request: ({ url, method, data, header, success, fail }) => {
      const target = new URL(url)
      if (method === 'GET') Object.entries(data ?? {}).forEach(([k, v]) => target.searchParams.set(k, v))
      fetch(target, {
        method,
        headers: { 'content-type': 'application/json', ...header },
        body: method === 'GET' || data === undefined ? undefined : JSON.stringify(data),
      }).then(async (res) => success({ statusCode: res.status, data: await res.json() }), fail)
    },
    downloadFile: ({ url, success, fail }) =>
      fetch(url).then((res) => success({ statusCode: res.status, tempFilePath: '/tmp/file' }), fail),
    openDocument: ({ success }) => success(),
    createInnerAudioContext: () => ({ play() {}, destroy() {} }),
    showToast: ({ title }) => toasts.push(title),
    showModal: ({ success }) => success({ confirm: true }),
    navigateTo: ({ url }) => navigations.push(url),
    switchTab: ({ url }) => navigations.push(url),
    navigateBack: () => navigations.push('back'),
    setNavigationBarTitle: () => {},
    pageScrollTo: () => {},
  }
  const config = require('./config.js')
  config.apiUrl = baseUrl
  assert.equal(config.purchaseEnabled, false, '发布配置应为免费版')
  assert.equal(config.practiceEnabled, false, '发布配置应默认关闭在线练习')
  assert.equal(config.courseEnabled, false, '发布配置应默认隐藏录播课')

  const load = (name) => {
    let definition
    globalThis.Page = (d) => (definition = d)
    require(`./pages/${name}/${name}.js`)
    const wxml = readFileSync(path.join(root, `pages/${name}/${name}.wxml`), 'utf8')
    for (const [, handler] of wxml.matchAll(/\bbind[a-z]+="(\w+)"/g)) {
      assert.equal(typeof definition[handler], 'function', `${name}.wxml 绑定了不存在的方法 ${handler}`)
    }
    const page = {
      ...definition,
      data: structuredClone(definition.data),
      setData(change) {
        for (const [key, value] of Object.entries(change)) {
          const keys = key.split('.')
          const last = keys.pop()
          keys.reduce((o, k) => o[k], this.data)[last] = value
        }
      },
    }
    return page
  }

  const pages = JSON.parse(readFileSync(path.join(root, 'app.json'), 'utf8')).pages
  const loaded = Object.fromEntries(pages.map((p) => [p.split('/')[1], load(p.split('/')[1])]))
  const at = (dataset) => ({ currentTarget: { dataset } })
  const waitFor = async (condition, label) => {
    for (let i = 0; i < 100 && !condition(); i += 1) await new Promise((r) => setTimeout(r, 100))
    assert.ok(condition(), label)
  }

  // 游客：首页选学校、查资料包（4-Tab 架构：首页切资料库 Tab）
  const { home, materials, register, me, cart, queue, diamonds, downloads, legal, invite } = loaded
  const practiceHub = loaded['practice-hub']
  await home.onShow()
  assert.equal(home.data.pickingSchool, true)
  await home.pickSchool(at({ index: 0 }))
  assert.ok(home.data.featured.length >= 2, '首页应直接展示本校精选资料')
  home.pick(at({ field: 'stage', value: 'JUNIOR' }))
  home.searchPack()
  assert.equal(navigations.at(-1), '/pages/materials/materials')
  await materials.onShow()
  assert.ok(materials.data.all.length >= 2, '游客应能浏览资料')
  const paperId = materials.data.all.find((m) => m.fileExt === 'pdf').id
  await materials.download(at({ id: paperId }))
  await waitFor(() => navigations.at(-1) === '/pages/register/register', '游客下载应跳注册')

  // 注册 → 兑换 → 下载
  await register.onLoad()
  register.agree()
  register.pickGrade({ detail: { value: 7 } })
  await register.onPhone({ detail: { code: '13700000009' } })
  assert.equal(toasts.at(-1), '注册成功，已送 20 钻')
  await materials.load()
  await materials.addCart(at({ id: paperId }))
  await cart.onShow()
  assert.equal(cart.data.items.length, 1)
  await cart.checkout()
  await waitFor(() => navigations.at(-1).startsWith('/pages/queue/'), '结算后应进入下载页')
  queue.onLoad(Object.fromEntries(new URL(navigations.at(-1), 'http://x').searchParams))
  await waitFor(() => queue.data.list[0]?.status === '已下载', '文件应下载成功')

  await downloads.onShow()
  assert.equal(downloads.data.items.length, 1)
  await diamonds.load()
  assert.equal(diamonds.data.account.balance, 10)
  const buyFirst = () => diamonds.buy(at({ id: diamonds.data.account.packages[0].id }))
  await buyFirst()
  assert.equal(diamonds.data.account.balance, 10, '免费版不能购买')
  assert.equal(diamonds.data.purchaseEnabled, false)
  legal.onLoad({ type: 'agreement' })
  assert.ok(!/购买|支付/.test(JSON.stringify(legal.data.sections)), '免费版协议不应出现购买内容')
  config.purchaseEnabled = true
  await diamonds.load()
  await buyFirst()
  assert.equal(diamonds.data.account.balance, 70)
  await me.onShow()
  assert.equal(me.data.courseEnabled, false, '免费版应隐藏录播课入口')
  await me.pickGrade({ detail: { value: 8 } })
  assert.equal(me.data.user.grade, 9)
  await invite.onShow()
  assert.ok(invite.onShareAppMessage().path.includes('inviter='))
  legal.onLoad({ type: 'agreement' })
  assert.ok(legal.data.sections.length > 3)

  // 在线练习：默认关闭时不展示；开启后练习 Tab 与列表均可进入 → 答题判分 → 重进保留进度 → 重做
  const { practice } = loaded
  await practiceHub.onShow()
  assert.equal(practiceHub.data.enabled, false, '免费版练习 Tab 应关闭')
  assert.equal(practiceHub.data.items.length, 0)
  materials.onLoad({ schoolId: me.data.user.schoolId, stage: 'JUNIOR', subject: 'MATH' })
  await materials.load()
  assert.equal(materials.data.all.some((m) => m.isPractice), false, '免费版列表不应展示在线练习')
  config.practiceEnabled = true
  await practiceHub.onShow()
  assert.equal(practiceHub.data.enabled, true)
  assert.ok(practiceHub.data.items.length >= 1, '开启后练习 Tab 应展示本校章节练习')
  await materials.load()
  const chapter = materials.data.all.find((m) => m.isPractice)
  await materials.download(at({ id: chapter.id }))
  await waitFor(() => navigations.at(-1) === `/pages/practice/practice?id=${chapter.id}`, '点练习应进入练习页')
  await practice.onLoad({ id: chapter.id })
  assert.equal(practice.data.chapter.sectionCount, 7)
  assert.equal(practice.data.sections.filter((s) => s.ready).length, 2)
  assert.equal(practice.data.framework[0].nodes[0].target, 0)
  practice.go(at({ index: 2 }))
  assert.equal(practice.data.index, -1, '待补充的小节不可进入')
  practice.go(at({ index: 0 }))
  const [first, ...rest] = practice.data.section.questions
  practice.answer(at({ no: first.no, option: 0 }))
  assert.equal(practice.data.section.questions[0].options[0].state, 'wrong')
  assert.equal(practice.data.section.questions[0].options[2].state, 'right')
  practice.answer(at({ no: first.no, option: 2 }))
  assert.equal(practice.data.section.questions[0].correct, false, '答过的题不能改')
  rest.forEach((q) => practice.answer(at({ no: q.no, option: 1 })))
  assert.equal(practice.data.section.status, '未达标 75%')
  await practice.onLoad({ id: chapter.id })
  assert.equal(practice.data.sections[0].status, '未达标 75%')
  practice.go(at({ index: 0 }))
  practice.retry()
  assert.equal(practice.data.section.done, 0)

  materials.onLoad({ lead: '1' })
  materials.input({ ...at({ field: 'schoolName' }), detail: { value: '新学校' } })
  materials.input({ ...at({ field: 'phone' }), detail: { value: '13600000000' } })
  await materials.submitLead()
  assert.equal(materials.data.sent, true)
}
