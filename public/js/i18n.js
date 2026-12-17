/* i18n.js — 介面語系（繁中／简中／English）
 * 用法：I18N.t('key', {n:3})；HTML 用 data-i18n="key"、data-i18n-attr="aria-label=key;title=key2"
 * 切換語言時更新 <html lang>（分享元件、大廳聊天室都看它）並廣播 'langchange'。
 */
(function (w) {
  'use strict';
  var D = {};
  D['zh-TW'] = {
    'mode.levels': '闖關', 'mode.levels.sub': '依序解鎖，已完成 {a}/{b}', 'mode.random': '單機隨機', 'mode.random.sub': '選難度，每次都是新題目', 'mode.online': '線上競速', 'mode.online.sub': '和朋友玩同一題比誰快', 'mode.daily': '每日挑戰', 'rand.note': '挑一個難度，每次都是新題目；不影響闖關進度。', 'rand.best': '最佳 {t}・已完成 {n} 題', 'rand.none': '還沒玩過', 'hud.random': '{type}・單機隨機', 'res.nextRand': '再來一題', 'stats.random': '隨機題完成',
    'meta.title': '點點花園｜免費連點解謎・填滿連線、同色消除、一筆畫、數字連點畫',
    'app.name': '點點花園', 'app.tag': '連起每一個點，種出一座花園',
    'common.back': '返回', 'common.close': '關閉', 'common.ok': '確定', 'common.cancel': '取消',
    'home.lobby': '回遊戲大廳', 'home.sponsor': '贊助', 'home.daily': '每日挑戰', 'home.online': '線上競速', 'home.help': '玩法說明', 'home.stats': '我的紀錄',
    'home.pick': '選一座小花園開始', 'home.progress': '已完成 {a}/{b}',
    'type.flow': '花徑相連', 'type.dots': '點點消消', 'type.line': '一筆繞園', 'type.pix': '點點成畫',
    'type.flow.sub': '同色相連、填滿每一格', 'type.dots.sub': '同色連線消除，圍成方形全消', 'type.line.sub': '每條線只走一次，一筆畫完', 'type.pix.sub': '照數字連到底，插畫就浮現',
    'type.flow.act': '拖線連同色', 'type.dots.act': '拖過同色點消除', 'type.line.act': '拖著走過每條線', 'type.pix.act': '依序點數字',
    'tier.0': '幼幼', 'tier.1': '簡單', 'tier.2': '普通', 'tier.3': '困難', 'tier.4': '神話',
    'sel.title': '選擇關卡', 'sel.locked': '先完成前一關', 'sel.level': '第 {n} 關', 'sel.stars': '{n} 顆星',
    'hud.pause': '暫停', 'hud.hint': '提示', 'hud.undo': '復原', 'hud.restart': '重來', 'hud.time': '時間', 'hud.moves': '步數', 'hud.zoomIn': '放大', 'hud.zoomOut': '縮小', 'hud.zoomReset': '還原大小',
    'hud.level': '{type}・第 {n} 關', 'hud.daily': '{type}・每日挑戰', 'hud.online': '{type}・{tier}',
    'stat.flow': '連通 {c}/{p}・填滿 {f}%', 'stat.flowShort': '連通 {c}/{p}', 'stat.line': '已走 {u}/{t} 條線', 'stat.pix': '{d}/{t} 點', 'stat.dots': '剩 {m} 步',
    'msg.flowFill': '都接通了，還有 {n} 格空著！', 'msg.lineStuck': '這條路走不完了，退回幾步再試試', 'msg.lineStart': '從發亮的點開始', 'msg.hintsLeft': '提示剩 {n} 次', 'msg.noHint': '這關的提示用完了',
    'msg.shuffle': '沒有可連的點，重新撒一次種子', 'msg.square': '圍成方形！同色全消', 'msg.wrong': '下一個是 {n}',
    'goal.c': '收集', 'goal.ice': '冰塊', 'goal.anchor': '種子落地',
    'cd.go': '開始！', 'cd.aria': '{n} 秒後開始',
    'pause.title': '暫停中', 'nav.toSelect': '返回選關', 'nav.toRandom': '返回單機隨機', 'nav.toMode': '返回模式選單', 'pause.resume': '繼續', 'pause.restart': '重新開始', 'pause.home': '回到首頁',
    'res.win': '過關！', 'res.lose': '步數用完了', 'res.daily': '今日挑戰完成', 'res.time': '用時', 'res.moves': '剩餘步數', 'res.hints': '提示', 'res.miss': '點錯', 'res.score': '分數', 'res.best': '最佳', 'res.newBest': '新紀錄！',
    'res.next': '下一關', 'res.again': '再來一局', 'res.retry': '再試一次', 'res.room': '回到房間', 'res.home': '回到首頁', 'res.noRoom': '單機模式沒有房間', 'res.rank': '名次', 'res.dnf': '未完成',
    'daily.title': '每日挑戰', 'daily.date': '台北時間 {d}・普通難度', 'daily.done': '完成 {t}', 'daily.todo': '尚未挑戰', 'daily.streak': '連續 {n} 天', 'daily.note': '每天 0 點換新題，四種玩法各一題。',
    'stats.title': '我的紀錄', 'stats.cleared': '過關', 'stats.stars': '星星', 'stats.daily': '每日挑戰完成', 'stats.streak': '最長連續', 'stats.time': '總遊玩時間', 'stats.reset': '清除本機紀錄', 'stats.confirm': '確定要清除這台裝置的全部紀錄嗎？', 'stats.note': '紀錄只存在這台裝置的瀏覽器裡。',
    'set.title': '遊戲設定', 'set.music': '背景音樂', 'set.musicVol': '音樂音量', 'set.sfx': '遊戲音效', 'set.sfxVol': '音效音量', 'set.haptic': '觸控震動', 'set.hapticSub': '連線、過關時輕輕震一下', 'set.motion': '減少動態', 'set.motionSub': '關掉花瓣與彈跳動畫', 'set.shapes': '色彩輔助', 'set.shapesSub': '在圓點上加圖形，不只靠顏色分辨', 'set.bigNum': '大號數字', 'set.bigNumSub': '點點成畫的數字放大', 'set.reset': '恢復預設', 'set.done': '完成', 'set.on': '開啟', 'set.off': '關閉', 'set.open': '開啟遊戲設定', 'set.lang': '語言',
    'lang.label': '切換語言',
    'help.title': '玩法說明',
    'help.flow': '把同顏色的兩個端點用管線接起來。管線只能上下左右走、不能交叉，而且<b>每一格都要被填滿</b>才算過關。按住端點拖曳畫線，拖回去可以縮短。點一下端點可取消該色路線。畫過別的顏色會把它切斷。',
    'help.dots': '把<b>相鄰的同色圓點</b>連成一條線（上下左右，至少兩顆）就會消掉。線<b>繞回自己圍成方形</b>，場上同色圓點全部一起消！在步數用完前完成上方的目標：收集指定顏色、敲碎<b>冰塊</b>（消掉冰上的點）、讓<b>種子</b>落到最底下。灰色石塊不會動。',
    'help.line': '從任一點出發，沿著線條走，<b>每條線只能走一次</b>，要一筆走完全部的線。點與點之間可以點選或拖曳。提示：如果有兩個點連著奇數條線，就要從其中一個出發。',
    'help.pix': '從 1 開始照順序連到最後一個數字，全部連完就會浮現一幅插畫。可以一個一個點，也可以按住一路滑過去。兩指或右下按鈕可以放大縮小。',
    'help.modes': '<b>單機闖關</b>：五段難度（幼幼～神話）依序解鎖，每個難度的第一關都能直接玩。<br><b>每日挑戰</b>：每天四題，全世界同一題。<br><b>線上競速</b>：2～6 人同一題比快，也可以只觀戰。',
    'help.keys': '鍵盤：方向鍵移動游標（花徑相連可按 Tab 跳到下一個端點）、空白鍵或 Enter 落筆／選點、Backspace 復原、H 提示、R 重來、Esc 暫停。選單頁可按數字鍵選項、Esc 返回；結算頁 N 下一關、R 再來一局、H 回首頁。',
    'lobby.title': '線上競速', 'lobby.nick': '你的暱稱', 'lobby.nickPh': '輸入暱稱', 'lobby.random': '換一個', 'lobby.create': '開新房間', 'lobby.createSub': '選好難度，邀朋友同一題比快', 'lobby.roomName': '房間名稱（可留空）', 'lobby.type': '玩法', 'lobby.tier': '難度', 'lobby.private': '私人房間（只能用邀請連結進來）', 'lobby.createBtn': '建立房間', 'lobby.byCode': '用房號加入', 'lobby.join': '加入', 'lobby.watch': '觀戰', 'lobby.public': '公開房間', 'lobby.empty': '目前沒有公開房間，開一間吧！', 'lobby.players': '{n}/{m} 人', 'lobby.playing': '比賽中', 'lobby.waiting': '等待中',
    'lobby.inviteTitle': '收到房間邀請', 'lobby.inviteNote': '確認暱稱後加入房間 {code}（{role}）', 'lobby.inviteJoin': '以此暱稱加入', 'lobby.inviteCancel': '不用了',
    'conn.idle': '尚未連線', 'conn.loading': '正在喚醒伺服器…', 'conn.connecting': '連線中…', 'conn.connected': '已連線', 'conn.error': '連不上伺服器', 'conn.offline': '這個版本沒有設定伺服器，只能單機遊玩', 'conn.retry': '重新連線',
    'room.code': '房號', 'room.invite': '邀請', 'room.leave': '離開房間', 'room.ready': '準備好了', 'room.unready': '取消準備', 'room.start': '開始比賽', 'room.needReady': '所有玩家準備好才能開始', 'room.waitHost': '等房主開始', 'room.host': '房主', 'room.you': '你', 'room.spectator': '觀戰', 'room.player': '玩家', 'room.sit': '我要下場', 'room.stand': '改成觀戰', 'room.offline': '斷線中', 'room.finished': '完成 {t}', 'room.solving': '解題中 {p}%', 'room.summary': '戰況', 'room.chat': '聊天', 'room.chatPh': '說點什麼…', 'room.send': '送出', 'room.youSpec': '你是觀戰者', 'room.specView': '觀戰中：看大家的進度', 'room.waitOthers': '你完成了！等其他人…', 'room.timeLeft': '剩 {t}', 'room.settings': '房間設定（房主）', 'room.seats': '玩家席位', 'room.closed': '房間已關閉', 'room.closedNote': '房間裡已經沒有玩家了。', 'room.backLobby': '回到大廳', 'room.rematch': '再來一局', 'room.rematchVotes': '想再來一局 {a}/{b}', 'room.openSide': '戰況與聊天', 'room.unread': '{n} 則未讀', 'room.limit': '時限 {m} 分鐘', 'room.failedDots': '步數用完', 'room.retryDots': '再挑戰一次（時間繼續算）',
    'inv.title': '邀請朋友', 'inv.role': '邀請身分', 'inv.player': '一起比賽', 'inv.playerSub': '席位滿了會改成觀戰', 'inv.spec': '只觀戰', 'inv.specSub': '看得到進度，不能下場', 'inv.ttl': '有效時間', 'inv.make': '產生邀請連結', 'inv.copy': '複製', 'inv.copied': '已複製', 'inv.share': '分享', 'inv.revoke': '撤銷', 'inv.expires': '{t} 到期', 'inv.list': '目前有效的邀請', 'inv.none': '還沒有邀請連結',
    'err.gone': '找不到這個房間，可能已經關閉了。', 'err.full': '房間已滿。', 'err.expired': '這個邀請連結已經過期了。', 'err.revoked': '這個邀請連結已經被撤銷了。', 'err.invalid': '操作沒有成功，請再試一次。', 'err.notHost': '只有房主可以這樣做。', 'err.badSolution': '答案驗證失敗。', 'err.wrongType': '這是別種玩法的房間，請回首頁選那個玩法再加入。',
    'net.noServer': '沒有設定伺服器', 'net.unreachable': '伺服器沒有回應', 'net.failed': '連線失敗：{msg}', 'net.dropped': '連線中斷，正在重新連線…'
  };
  D['zh-CN'] = {
    'mode.levels': '闯关', 'mode.levels.sub': '依序解锁，已完成 {a}/{b}', 'mode.random': '单机随机', 'mode.random.sub': '选难度，每次都是新题目', 'mode.online': '在线竞速', 'mode.online.sub': '和朋友玩同一题比谁快', 'mode.daily': '每日挑战', 'rand.note': '挑一个难度，每次都是新题目；不影响闯关进度。', 'rand.best': '最佳 {t}・已完成 {n} 题', 'rand.none': '还没玩过', 'hud.random': '{type}・单机随机', 'res.nextRand': '再来一题', 'stats.random': '随机题完成',
    'meta.title': '点点花园｜免费连点解谜・填满连线、同色消除、一笔画、数字连点画',
    'app.name': '点点花园', 'app.tag': '连起每一个点，种出一座花园',
    'common.back': '返回', 'common.close': '关闭', 'common.ok': '确定', 'common.cancel': '取消',
    'home.lobby': '回游戏大厅', 'home.sponsor': '赞助', 'home.daily': '每日挑战', 'home.online': '在线竞速', 'home.help': '玩法说明', 'home.stats': '我的记录',
    'home.pick': '选一座小花园开始', 'home.progress': '已完成 {a}/{b}',
    'type.flow': '花径相连', 'type.dots': '点点消消', 'type.line': '一笔绕园', 'type.pix': '点点成画',
    'type.flow.sub': '同色相连、填满每一格', 'type.dots.sub': '同色连线消除，围成方形全消', 'type.line.sub': '每条线只走一次，一笔画完', 'type.pix.sub': '照数字连到底，插画就浮现',
    'type.flow.act': '拖线连同色', 'type.dots.act': '拖过同色点消除', 'type.line.act': '拖着走过每条线', 'type.pix.act': '依序点数字',
    'tier.0': '幼幼', 'tier.1': '简单', 'tier.2': '普通', 'tier.3': '困难', 'tier.4': '神话',
    'sel.title': '选择关卡', 'sel.locked': '先完成前一关', 'sel.level': '第 {n} 关', 'sel.stars': '{n} 颗星',
    'hud.pause': '暂停', 'hud.hint': '提示', 'hud.undo': '撤销', 'hud.restart': '重来', 'hud.time': '时间', 'hud.moves': '步数', 'hud.zoomIn': '放大', 'hud.zoomOut': '缩小', 'hud.zoomReset': '还原大小',
    'hud.level': '{type}・第 {n} 关', 'hud.daily': '{type}・每日挑战', 'hud.online': '{type}・{tier}',
    'stat.flow': '连通 {c}/{p}・填满 {f}%', 'stat.flowShort': '连通 {c}/{p}', 'stat.line': '已走 {u}/{t} 条线', 'stat.pix': '{d}/{t} 点', 'stat.dots': '剩 {m} 步',
    'msg.flowFill': '都接通了，还有 {n} 格空着！', 'msg.lineStuck': '这条路走不完了，退回几步再试试', 'msg.lineStart': '从发亮的点开始', 'msg.hintsLeft': '提示剩 {n} 次', 'msg.noHint': '这关的提示用完了',
    'msg.shuffle': '没有可连的点，重新撒一次种子', 'msg.square': '围成方形！同色全消', 'msg.wrong': '下一个是 {n}',
    'goal.c': '收集', 'goal.ice': '冰块', 'goal.anchor': '种子落地',
    'cd.go': '开始！', 'cd.aria': '{n} 秒后开始',
    'pause.title': '暂停中', 'nav.toSelect': '返回选关', 'nav.toRandom': '返回单机随机', 'nav.toMode': '返回模式选单', 'pause.resume': '继续', 'pause.restart': '重新开始', 'pause.home': '回到首页',
    'res.win': '过关！', 'res.lose': '步数用完了', 'res.daily': '今日挑战完成', 'res.time': '用时', 'res.moves': '剩余步数', 'res.hints': '提示', 'res.miss': '点错', 'res.score': '分数', 'res.best': '最佳', 'res.newBest': '新纪录！',
    'res.next': '下一关', 'res.again': '再来一局', 'res.retry': '再试一次', 'res.room': '回到房间', 'res.home': '回到首页', 'res.noRoom': '单机模式没有房间', 'res.rank': '名次', 'res.dnf': '未完成',
    'daily.title': '每日挑战', 'daily.date': '台北时间 {d}・普通难度', 'daily.done': '完成 {t}', 'daily.todo': '尚未挑战', 'daily.streak': '连续 {n} 天', 'daily.note': '每天 0 点换新题，四种玩法各一题。',
    'stats.title': '我的记录', 'stats.cleared': '过关', 'stats.stars': '星星', 'stats.daily': '每日挑战完成', 'stats.streak': '最长连续', 'stats.time': '总游玩时间', 'stats.reset': '清除本机记录', 'stats.confirm': '确定要清除这台设备的全部记录吗？', 'stats.note': '记录只存在这台设备的浏览器里。',
    'set.title': '游戏设置', 'set.music': '背景音乐', 'set.musicVol': '音乐音量', 'set.sfx': '游戏音效', 'set.sfxVol': '音效音量', 'set.haptic': '触控震动', 'set.hapticSub': '连线、过关时轻轻震一下', 'set.motion': '减少动态', 'set.motionSub': '关掉花瓣与弹跳动画', 'set.shapes': '色彩辅助', 'set.shapesSub': '在圆点上加图形，不只靠颜色分辨', 'set.bigNum': '大号数字', 'set.bigNumSub': '点点成画的数字放大', 'set.reset': '恢复默认', 'set.done': '完成', 'set.on': '开启', 'set.off': '关闭', 'set.open': '打开游戏设置', 'set.lang': '语言',
    'lang.label': '切换语言',
    'help.title': '玩法说明',
    'help.flow': '把同颜色的两个端点用管线接起来。管线只能上下左右走、不能交叉，而且<b>每一格都要被填满</b>才算过关。按住端点拖动画线，拖回去可以缩短。点一下端点可取消该颜色的路线。画过别的颜色会把它切断。',
    'help.dots': '把<b>相邻的同色圆点</b>连成一条线（上下左右，至少两颗）就会消掉。线<b>绕回自己围成方形</b>，场上同色圆点全部一起消！在步数用完前完成上方的目标：收集指定颜色、敲碎<b>冰块</b>（消掉冰上的点）、让<b>种子</b>落到最底下。灰色石块不会动。',
    'help.line': '从任一点出发，沿着线条走，<b>每条线只能走一次</b>，要一笔走完全部的线。点与点之间可以点选或拖动。提示：如果有两个点连着奇数条线，就要从其中一个出发。',
    'help.pix': '从 1 开始照顺序连到最后一个数字，全部连完就会浮现一幅插画。可以一个一个点，也可以按住一路滑过去。两指或右下按钮可以放大缩小。',
    'help.modes': '<b>单机闯关</b>：五段难度（幼幼～神话）依序解锁，每个难度的第一关都能直接玩。<br><b>每日挑战</b>：每天四题，全世界同一题。<br><b>在线竞速</b>：2～6 人同一题比快，也可以只观战。',
    'help.keys': '键盘：方向键移动光标（花径相连可按 Tab 跳到下一个端点）、空格或 Enter 落笔／选点、Backspace 撤销、H 提示、R 重来、Esc 暂停。菜单页可按数字键选项、Esc 返回；结算页 N 下一关、R 再来一局、H 回首页。',
    'lobby.title': '在线竞速', 'lobby.nick': '你的昵称', 'lobby.nickPh': '输入昵称', 'lobby.random': '换一个', 'lobby.create': '开新房间', 'lobby.createSub': '选好难度，邀朋友同一题比快', 'lobby.roomName': '房间名称（可留空）', 'lobby.type': '玩法', 'lobby.tier': '难度', 'lobby.private': '私人房间（只能用邀请链接进来）', 'lobby.createBtn': '创建房间', 'lobby.byCode': '用房号加入', 'lobby.join': '加入', 'lobby.watch': '观战', 'lobby.public': '公开房间', 'lobby.empty': '目前没有公开房间，开一间吧！', 'lobby.players': '{n}/{m} 人', 'lobby.playing': '比赛中', 'lobby.waiting': '等待中',
    'lobby.inviteTitle': '收到房间邀请', 'lobby.inviteNote': '确认昵称后加入房间 {code}（{role}）', 'lobby.inviteJoin': '以此昵称加入', 'lobby.inviteCancel': '不用了',
    'conn.idle': '尚未连接', 'conn.loading': '正在唤醒服务器…', 'conn.connecting': '连接中…', 'conn.connected': '已连接', 'conn.error': '连不上服务器', 'conn.offline': '这个版本没有设置服务器，只能单机游玩', 'conn.retry': '重新连接',
    'room.code': '房号', 'room.invite': '邀请', 'room.leave': '离开房间', 'room.ready': '准备好了', 'room.unready': '取消准备', 'room.start': '开始比赛', 'room.needReady': '所有玩家准备好才能开始', 'room.waitHost': '等房主开始', 'room.host': '房主', 'room.you': '你', 'room.spectator': '观战', 'room.player': '玩家', 'room.sit': '我要上场', 'room.stand': '改成观战', 'room.offline': '断线中', 'room.finished': '完成 {t}', 'room.solving': '解题中 {p}%', 'room.summary': '战况', 'room.chat': '聊天', 'room.chatPh': '说点什么…', 'room.send': '发送', 'room.youSpec': '你是观战者', 'room.specView': '观战中：看大家的进度', 'room.waitOthers': '你完成了！等其他人…', 'room.timeLeft': '剩 {t}', 'room.settings': '房间设置（房主）', 'room.seats': '玩家席位', 'room.closed': '房间已关闭', 'room.closedNote': '房间里已经没有玩家了。', 'room.backLobby': '回到大厅', 'room.rematch': '再来一局', 'room.rematchVotes': '想再来一局 {a}/{b}', 'room.openSide': '战况与聊天', 'room.unread': '{n} 条未读', 'room.limit': '时限 {m} 分钟', 'room.failedDots': '步数用完', 'room.retryDots': '再挑战一次（时间继续算）',
    'inv.title': '邀请朋友', 'inv.role': '邀请身份', 'inv.player': '一起比赛', 'inv.playerSub': '席位满了会改成观战', 'inv.spec': '只观战', 'inv.specSub': '看得到进度，不能上场', 'inv.ttl': '有效时间', 'inv.make': '生成邀请链接', 'inv.copy': '复制', 'inv.copied': '已复制', 'inv.share': '分享', 'inv.revoke': '撤销', 'inv.expires': '{t} 到期', 'inv.list': '目前有效的邀请', 'inv.none': '还没有邀请链接',
    'err.gone': '找不到这个房间，可能已经关闭了。', 'err.full': '房间已满。', 'err.expired': '这个邀请链接已经过期了。', 'err.revoked': '这个邀请链接已经被撤销了。', 'err.invalid': '操作没有成功，请再试一次。', 'err.notHost': '只有房主可以这样做。', 'err.badSolution': '答案验证失败。', 'err.wrongType': '这是别种玩法的房间，请回首页选那个玩法再加入。',
    'net.noServer': '没有设置服务器', 'net.unreachable': '服务器没有响应', 'net.failed': '连接失败：{msg}', 'net.dropped': '连接中断，正在重新连接…'
  };
  D.en = {
    'mode.levels': 'Levels', 'mode.levels.sub': 'Unlock in order · {a}/{b} cleared', 'mode.random': 'Solo random', 'mode.random.sub': 'Pick a difficulty, fresh puzzle every time', 'mode.online': 'Online race', 'mode.online.sub': 'Race friends on the same puzzle', 'mode.daily': 'Daily challenge', 'rand.note': 'Pick a difficulty for a fresh puzzle each time. Level progress is not affected.', 'rand.best': 'Best {t} · {n} solved', 'rand.none': 'Not played yet', 'hud.random': '{type} · Solo random', 'res.nextRand': 'Next puzzle', 'stats.random': 'Random solved',
    'meta.title': 'Dot Garden | Free dot puzzles – Flow fill, color match, one-stroke, connect-the-dots',
    'app.name': 'Dot Garden', 'app.tag': 'Connect every dot, grow a garden',
    'common.back': 'Back', 'common.close': 'Close', 'common.ok': 'OK', 'common.cancel': 'Cancel',
    'home.lobby': 'Game lobby', 'home.sponsor': 'Sponsor', 'home.daily': 'Daily', 'home.online': 'Online race', 'home.help': 'How to play', 'home.stats': 'My records',
    'home.pick': 'Pick a garden to start', 'home.progress': '{a}/{b} cleared',
    'type.flow': 'Garden Paths', 'type.dots': 'Dot Pop', 'type.line': 'One Stroke', 'type.pix': 'Dot Pictures',
    'type.flow.sub': 'Link pairs, fill every cell', 'type.dots.sub': 'Link same colors; close a square to clear all', 'type.line.sub': 'Trace every line exactly once', 'type.pix.sub': 'Join the numbers to reveal a picture',
    'type.flow.act': 'Drag to join colors', 'type.dots.act': 'Drag through same colors', 'type.line.act': 'Drag along every line', 'type.pix.act': 'Tap numbers in order',
    'tier.0': 'Tiny', 'tier.1': 'Easy', 'tier.2': 'Normal', 'tier.3': 'Hard', 'tier.4': 'Mythic',
    'sel.title': 'Choose a level', 'sel.locked': 'Clear the previous level first', 'sel.level': 'Level {n}', 'sel.stars': '{n} stars',
    'hud.pause': 'Pause', 'hud.hint': 'Hint', 'hud.undo': 'Undo', 'hud.restart': 'Restart', 'hud.time': 'Time', 'hud.moves': 'Moves', 'hud.zoomIn': 'Zoom in', 'hud.zoomOut': 'Zoom out', 'hud.zoomReset': 'Reset zoom',
    'hud.level': '{type} · Level {n}', 'hud.daily': '{type} · Daily', 'hud.online': '{type} · {tier}',
    'stat.flow': 'Linked {c}/{p} · Filled {f}%', 'stat.flowShort': 'Linked {c}/{p}', 'stat.line': '{u}/{t} lines', 'stat.pix': '{d}/{t} dots', 'stat.dots': '{m} moves left',
    'msg.flowFill': 'All linked — {n} empty cells left!', 'msg.lineStuck': 'This route can’t finish. Step back a few moves.', 'msg.lineStart': 'Start from the glowing dot', 'msg.hintsLeft': '{n} hints left', 'msg.noHint': 'No hints left for this level',
    'msg.shuffle': 'No moves left — reseeding the garden', 'msg.square': 'Square! All of that color cleared', 'msg.wrong': 'Next is {n}',
    'goal.c': 'Collect', 'goal.ice': 'Ice', 'goal.anchor': 'Seeds down',
    'cd.go': 'Go!', 'cd.aria': 'Starting in {n}',
    'pause.title': 'Paused', 'nav.toSelect': 'Back to levels', 'nav.toRandom': 'Back to Random', 'nav.toMode': 'Back to modes', 'pause.resume': 'Resume', 'pause.restart': 'Restart', 'pause.home': 'Home',
    'res.win': 'Cleared!', 'res.lose': 'Out of moves', 'res.daily': 'Daily done', 'res.time': 'Time', 'res.moves': 'Moves left', 'res.hints': 'Hints', 'res.miss': 'Misses', 'res.score': 'Score', 'res.best': 'Best', 'res.newBest': 'New best!',
    'res.next': 'Next level', 'res.again': 'Play again', 'res.retry': 'Try again', 'res.room': 'Back to room', 'res.home': 'Home', 'res.noRoom': 'No room in solo mode', 'res.rank': 'Rank', 'res.dnf': 'Not finished',
    'daily.title': 'Daily challenge', 'daily.date': 'Taipei time {d} · Normal', 'daily.done': 'Done {t}', 'daily.todo': 'Not played', 'daily.streak': '{n}-day streak', 'daily.note': 'New puzzles at midnight — one for each game.',
    'stats.title': 'My records', 'stats.cleared': 'Cleared', 'stats.stars': 'Stars', 'stats.daily': 'Dailies done', 'stats.streak': 'Best streak', 'stats.time': 'Total play time', 'stats.reset': 'Clear local records', 'stats.confirm': 'Clear all records on this device?', 'stats.note': 'Records are stored only in this browser.',
    'set.title': 'Settings', 'set.music': 'Music', 'set.musicVol': 'Music volume', 'set.sfx': 'Sound effects', 'set.sfxVol': 'Effects volume', 'set.haptic': 'Vibration', 'set.hapticSub': 'A light buzz on links and wins', 'set.motion': 'Reduce motion', 'set.motionSub': 'Turn off petals and bounces', 'set.shapes': 'Color assist', 'set.shapesSub': 'Add symbols so colors aren’t the only cue', 'set.bigNum': 'Large numbers', 'set.bigNumSub': 'Bigger numbers in Dot Pictures', 'set.reset': 'Reset', 'set.done': 'Done', 'set.on': 'On', 'set.off': 'Off', 'set.open': 'Open settings', 'set.lang': 'Language',
    'lang.label': 'Change language',
    'help.title': 'How to play',
    'help.flow': 'Connect each pair of same-colored dots with a pipe. Pipes go up, down, left or right, never cross, and <b>every cell must be filled</b>. Drag from a dot to draw or drag back to shorten. Tap an endpoint to clear its pipe. Drawing over another color cuts it.',
    'help.dots': 'Link <b>adjacent dots of the same color</b> (at least two, no diagonals) to pop them. <b>Loop back to close a square</b> and every dot of that color pops! Meet the goals before you run out of moves: collect colors, crack <b>ice</b> (pop the dot on it) and bring <b>seeds</b> to the bottom. Gray stones never move.',
    'help.line': 'Start anywhere and trace along the lines — <b>each line only once</b> — until all are drawn in one stroke. Tap or drag between points. Tip: if two points have an odd number of lines, start at one of them.',
    'help.pix': 'Join the numbers in order from 1 to the last one and a picture appears. Tap one by one or slide across them. Pinch or use the corner buttons to zoom.',
    'help.modes': '<b>Levels</b>: five difficulties from Tiny to Mythic unlock in order; the first level of every difficulty is always open.<br><b>Daily</b>: four puzzles a day, same for everyone.<br><b>Online race</b>: 2–6 players race on the same puzzle, or just watch.',
    'help.keys': 'Keyboard: arrows move the cursor (Tab jumps to the next endpoint in Flow), Space/Enter to draw or pick, Backspace to undo, H for hint, R to restart, Esc to pause. On menus: number keys pick an option, Esc goes back. On results: N next, R again, H home.',
    'lobby.title': 'Online race', 'lobby.nick': 'Your nickname', 'lobby.nickPh': 'Type a nickname', 'lobby.random': 'Shuffle', 'lobby.create': 'New room', 'lobby.createSub': 'Pick a difficulty and race friends on one puzzle', 'lobby.roomName': 'Room name (optional)', 'lobby.type': 'Game', 'lobby.tier': 'Difficulty', 'lobby.private': 'Private (invite link only)', 'lobby.createBtn': 'Create room', 'lobby.byCode': 'Join by code', 'lobby.join': 'Join', 'lobby.watch': 'Watch', 'lobby.public': 'Public rooms', 'lobby.empty': 'No public rooms yet — open one!', 'lobby.players': '{n}/{m}', 'lobby.playing': 'Racing', 'lobby.waiting': 'Waiting',
    'lobby.inviteTitle': 'Room invitation', 'lobby.inviteNote': 'Confirm your nickname to join room {code} ({role})', 'lobby.inviteJoin': 'Join with this name', 'lobby.inviteCancel': 'No thanks',
    'conn.idle': 'Not connected', 'conn.loading': 'Waking the server…', 'conn.connecting': 'Connecting…', 'conn.connected': 'Connected', 'conn.error': 'Can’t reach the server', 'conn.offline': 'No server configured — solo play only', 'conn.retry': 'Reconnect',
    'room.code': 'Room', 'room.invite': 'Invite', 'room.leave': 'Leave room', 'room.ready': 'Ready', 'room.unready': 'Not ready', 'room.start': 'Start race', 'room.needReady': 'Everyone must be ready to start', 'room.waitHost': 'Waiting for the host', 'room.host': 'Host', 'room.you': 'You', 'room.spectator': 'Watching', 'room.player': 'Player', 'room.sit': 'Join the race', 'room.stand': 'Switch to watching', 'room.offline': 'Offline', 'room.finished': 'Done {t}', 'room.solving': 'Solving {p}%', 'room.summary': 'Status', 'room.chat': 'Chat', 'room.chatPh': 'Say something…', 'room.send': 'Send', 'room.youSpec': 'You are watching', 'room.specView': 'Watching: everyone’s progress', 'room.waitOthers': 'Done! Waiting for others…', 'room.timeLeft': '{t} left', 'room.settings': 'Room settings (host)', 'room.seats': 'Players', 'room.closed': 'Room closed', 'room.closedNote': 'No players are left in this room.', 'room.backLobby': 'Back to lobby', 'room.rematch': 'Play again', 'room.rematchVotes': 'Rematch {a}/{b}', 'room.openSide': 'Status & chat', 'room.unread': '{n} unread', 'room.limit': '{m}-minute limit', 'room.failedDots': 'Out of moves', 'room.retryDots': 'Try again (clock keeps running)',
    'inv.title': 'Invite friends', 'inv.role': 'Invite as', 'inv.player': 'Racer', 'inv.playerSub': 'Becomes a spectator if seats are full', 'inv.spec': 'Spectator', 'inv.specSub': 'Can watch progress only', 'inv.ttl': 'Valid for', 'inv.make': 'Create invite link', 'inv.copy': 'Copy', 'inv.copied': 'Copied', 'inv.share': 'Share', 'inv.revoke': 'Revoke', 'inv.expires': 'Expires {t}', 'inv.list': 'Active invites', 'inv.none': 'No invite links yet',
    'err.gone': 'Room not found — it may have closed.', 'err.full': 'The room is full.', 'err.expired': 'This invite link has expired.', 'err.revoked': 'This invite link was revoked.', 'err.invalid': 'That didn’t work, please try again.', 'err.notHost': 'Only the host can do that.', 'err.badSolution': 'Solution check failed.', 'err.wrongType': 'That room is for a different game. Go back home and pick that game to join.',
    'net.noServer': 'No server configured', 'net.unreachable': 'Server not responding', 'net.failed': 'Connection failed: {msg}', 'net.dropped': 'Connection lost, reconnecting…'
  };

  var HTML_LANG = { 'zh-TW': 'zh-Hant', 'zh-CN': 'zh-Hans', en: 'en' };
  var KEY = 'dot-garden:lang';
  var lang = 'zh-TW';
  try { var saved = localStorage.getItem(KEY); if (D[saved]) lang = saved; } catch (e) { /* 無痕模式 */ }

  function t(key, params) {
    var s = D[lang][key];
    if (s == null) s = D['zh-TW'][key];
    if (s == null) return key;
    if (params) s = s.replace(/\{(\w+)\}/g, function (m, k) { return params[k] != null ? params[k] : m; });
    return s;
  }

  function apply(root) {
    var r = root || document;
    r.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    r.querySelectorAll('[data-i18n-html]').forEach(function (el) { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
    r.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var kv = pair.split('='); if (kv.length === 2) el.setAttribute(kv[0].trim(), t(kv[1].trim()));
      });
    });
  }

  function set(next) {
    if (!D[next]) return;
    lang = next;
    try { localStorage.setItem(KEY, next); } catch (e) { /* 忽略 */ }
    document.documentElement.lang = HTML_LANG[next];
    document.title = t('meta.title');
    apply();
    w.dispatchEvent(new CustomEvent('langchange', { detail: { lang: next } }));
    document.dispatchEvent(new CustomEvent('i18n:change', { detail: { lang: next } }));
  }

  w.I18N = {
    t: t, apply: apply, set: set, dict: D, LANGS: ['zh-TW', 'zh-CN', 'en'],
    LABEL: { 'zh-TW': '繁體中文', 'zh-CN': '简体中文', en: 'English' },
    SHORT: { 'zh-TW': '繁', 'zh-CN': '简', en: 'EN' },
    get lang() { return lang; },
    get htmlLang() { return HTML_LANG[lang]; }
  };
  document.documentElement.lang = HTML_LANG[lang];
}(window));
