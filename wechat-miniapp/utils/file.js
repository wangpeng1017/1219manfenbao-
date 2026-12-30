// 资料文件的下载、打开、播放、转发（文件处理唯一入口）
const api = require('./request')

const AUDIO = ['mp3', 'm4a', 'wav']

const isAudio = (ext) => AUDIO.indexOf(ext) >= 0

async function fetchFile(id) {
  const info = await api.get(`/api/mp/materials/${id}/download`)
  return new Promise((resolve, reject) => {
    wx.downloadFile({
      url: info.url,
      success: (res) =>
        res.statusCode === 200
          ? resolve({ path: res.tempFilePath, ext: info.fileExt, name: info.fileName })
          : reject(new Error('下载失败，请重试')),
      fail: () => reject(new Error('下载失败，请检查网络'))
    })
  })
}

// 文档：打开后可从右上角菜单保存或转发
function openDocument(file) {
  return new Promise((resolve, reject) => {
    wx.openDocument({
      filePath: file.path,
      fileType: file.ext,
      showMenu: true,
      success: resolve,
      fail: () => reject(new Error('打开失败，请转发到聊天后查看'))
    })
  })
}

// 音频没有文档预览能力，小程序内播放
let player = null
function playAudio(file) {
  if (player) player.destroy()
  player = wx.createInnerAudioContext()
  player.src = file.path
  player.play()
}

function stopAudio() {
  if (player) player.destroy()
  player = null
}

function share(file) {
  wx.shareFileMessage({ filePath: file.path, fileName: file.name, fail: () => {} })
}

module.exports = { isAudio, fetchFile, openDocument, playAudio, stopAudio, share }
