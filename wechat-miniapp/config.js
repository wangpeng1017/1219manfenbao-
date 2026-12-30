// 发版前把 apiUrl 换成已备案的 HTTPS 域名，并在小程序后台配置 request / downloadFile 合法域名
module.exports = {
  apiUrl: 'http://localhost:3000',
  // 买钻开关：免费版为 false，小程序内不出现任何购买入口。改为 true 必须重新提审（需「课程销售」类目），并同步后端 PURCHASE_ENABLED=1
  purchaseEnabled: false,
  // 录播课二维码图片放到 images/ 后填路径；留空则只显示客服入口
  courseQrcode: ''
}
