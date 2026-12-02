import { AppLanguage } from '../types';

/**
 * Idiomatic Simplified -> Traditional Chinese software terms (applied before char-by-char conversion)
 */
const TW_TERM_PAIRS: ReadonlyArray<[string, string]> = [
  ['偏好设置', '偏好設定'],
  ['思维导图', '心智圖'],
  ['文件夹', '資料夾'],
  ['回收站', '資源回收筒'],
  ['剪贴板', '剪貼簿'],
  ['快捷键', '快捷鍵'],
  ['实时分屏', '即時分屏'],
  ['自由画板', '自由畫板'],
  ['参考板', '參考板'],
  ['关系图', '關聯圖'],
  ['模板中心', '範本中心'],
  ['项目看板与排期', '專案看板與排程'],
  ['项目看板', '專案看板'],
  ['智能创建', '智慧建立'],
  ['默认', '預設'],
  ['软件', '軟體'],
  ['文件', '檔案'],
  ['文档', '文件'],
  ['视图', '檢視'],
  ['界面', '介面'],
  ['屏幕', '螢幕'],
  ['鼠标', '滑鼠'],
  ['搜索', '搜尋'],
  ['导入', '匯入'],
  ['导出', '匯出'],
  ['数据', '資料'],
  ['链接', '連結'],
  ['视频', '影片'],
  ['音频', '音訊'],
  ['设置', '設定'],
  ['自定义', '自訂'],
  ['恢复', '還原'],
  ['保存', '儲存'],
  ['新建', '新增'],
  ['删除', '刪除'],
  ['本地', '本機'],
  ['反馈', '回饋'],
  ['支持', '支援'],
  ['字号', '字級'],
  ['缩进', '縮排'],
  ['滚动', '捲動'],
  ['粘贴', '貼上'],
  ['拷贝', '複製'],
  ['复制', '複製'],
  ['打印', '列印'],
  ['账号', '帳號'],
  ['登录', '登入'],
  ['退出', '結束'],
  ['激活', '啟用'],
  ['禁用', '停用'],
  ['开启', '開啟'],
  ['关闭', '關閉'],
  ['创建', '建立'],
  ['信息', '資訊'],
  ['网络', '網路'],
  ['缓存', '快取'],
  ['内存', '記憶體'],
  ['硬件', '硬體'],
  ['窗口', '視窗'],
  ['菜单', '選單'],
  ['图标', '圖示'],
  ['按钮', '按鈕'],
  ['标签', '標籤'],
  ['模板', '範本'],
  ['项目', '專案'],
  ['排期', '排程'],
  ['智能', '智慧'],
  ['离线', '離線'],
  ['在线', '線上'],
  ['云端', '雲端'],
  ['升级', '升級'],
  ['下载', '下載'],
  ['上传', '上傳'],
  ['预览', '預覽'],
  ['缩放', '縮放'],
  ['画廊', '畫廊'],
  ['网格', '網格'],
  ['列表', '清單'],
  ['表格', '表格'],
  ['日历', '行事曆'],
  ['时间轴', '時間軸'],
  ['大纲', '大綱'],
  ['随记', '隨記'],
];

/**
 * Exact 1-to-1 Simplified -> Traditional Chinese character pairs (zero risk of index misalignment)
 */
const S2T_CHAR_MAP: Record<string, string> = {
  万: '萬', 与: '與', 专: '專', 业: '業', 东: '東', 丝: '絲', 两: '兩', 严: '嚴', 丧: '喪', 个: '個',
  丰: '豐', 临: '臨', 为: '為', 丽: '麗', 举: '舉', 么: '麼', 义: '義', 乐: '樂', 习: '習', 乡: '鄉',
  书: '書', 买: '買', 乱: '亂', 争: '爭', 于: '於', 亏: '虧', 云: '雲', 亚: '亞', 产: '產', 亲: '親',
  亿: '億', 仅: '僅', 从: '從', 仪: '儀', 们: '們', 价: '價', 众: '眾', 优: '優', 会: '會', 传: '傳',
  伤: '傷', 伪: '偽', 体: '體', 余: '餘', 佣: '傭', 侠: '俠', 侧: '側', 侦: '偵', 侨: '僑', 备: '備',
  复: '複', 倾: '傾', 偿: '償', 储: '儲', 儿: '兒', 兑: '兌', 党: '黨', 兰: '蘭', 关: '關', 兴: '興',
  养: '養', 兽: '獸', 内: '內', 册: '冊', 写: '寫', 军: '軍', 农: '農', 冲: '沖', 决: '決', 况: '況',
  冻: '凍', 净: '淨', 准: '準', 凉: '涼', 减: '減', 凑: '湊', 几: '幾', 凭: '憑', 击: '擊', 划: '劃',
  刘: '劉', 则: '則', 刚: '剛', 创: '創', 删: '刪', 别: '別', 制: '製', 剂: '劑', 剑: '劍', 剧: '劇',
  劝: '勸', 办: '辦', 务: '務', 动: '動', 励: '勵', 劲: '勁', 劳: '勞', 势: '勢', 勋: '勳', 匀: '勻',
  区: '區', 医: '醫', 华: '華', 协: '協', 单: '單', 卖: '賣', 卢: '盧', 卫: '衛', 却: '卻', 厂: '廠',
  厅: '廳', 历: '歷', 厉: '厲', 压: '壓', 厌: '厭', 厕: '廁', 厢: '廂', 县: '縣', 参: '參', 双: '雙',
  发: '發', 变: '變', 叙: '敘', 叠: '疊', 叶: '葉', 号: '號', 叹: '歎', 后: '後', 吓: '嚇', 吗: '嗎',
  听: '聽', 启: '啟', 员: '員', 响: '響', 哑: '啞', 唤: '喚', 问: '問', 喷: '噴', 团: '團', 园: '園',
  国: '國', 图: '圖', 圆: '圓', 圣: '聖', 场: '場', 坏: '壞', 块: '塊', 坚: '堅', 坛: '壇', 坠: '墜',
  垫: '墊', 堕: '墮', 墙: '牆', 壮: '壯', 声: '聲', 壳: '殼', 壶: '壺', 处: '處', 够: '夠', 梦: '夢',
  伙: '夥', 头: '頭', 夸: '誇', 夹: '夾', 夺: '奪', 奋: '奮', 奖: '獎', 奥: '奧', 妆: '妝', 妇: '婦',
  妈: '媽', 娱: '娛', 孙: '孫', 学: '學', 宁: '寧', 宝: '寶', 实: '實', 宠: '寵', 审: '審', 宪: '憲',
  宫: '宮', 宽: '寬', 宾: '賓', 寝: '寢', 对: '對', 寻: '尋', 导: '導', 寿: '壽', 将: '將', 尔: '爾',
  尘: '塵', 尝: '嘗', 尽: '盡', 层: '層', 屉: '屜', 届: '屆', 属: '屬', 岁: '歲', 岗: '崗', 岛: '島',
  岭: '嶺', 峡: '峽', 币: '幣', 帅: '帥', 师: '師', 帐: '帳', 帘: '簾', 带: '帶', 帮: '幫', 并: '並',
  广: '廣', 庄: '莊', 庆: '慶', 库: '庫', 应: '應', 庙: '廟', 庞: '龐', 废: '廢', 开: '開', 异: '異',
  弃: '棄', 弹: '彈', 强: '強', 归: '歸', 当: '當', 录: '錄', 彻: '徹', 径: '徑', 征: '徵', 态: '態',
  怀: '懷', 悬: '懸', 惊: '驚', 惯: '慣', 恼: '惱', 恶: '惡', 忧: '憂', 总: '總', 恋: '戀', 恳: '懇',
  恒: '恆', 惨: '慘', 惩: '懲', 惫: '憊', 惭: '慚', 愤: '憤', 愿: '願', 懒: '懶', 戏: '戲', 战: '戰',
  户: '戶', 扑: '撲', 执: '執', 扩: '擴', 扫: '掃', 扬: '揚', 扰: '擾', 抚: '撫', 抢: '搶', 护: '護',
  报: '報', 担: '擔', 拟: '擬', 拢: '攏', 拣: '揀', 拥: '擁', 拦: '攔', 拧: '擰', 拨: '撥', 择: '擇',
  挂: '掛', 挚: '摯', 损: '損', 换: '換', 据: '據', 搅: '攪', 携: '攜', 摄: '攝', 摆: '擺', 摇: '搖',
  摊: '攤', 撑: '撐', 敌: '敵', 敛: '斂', 数: '數', 断: '斷', 无: '無', 旧: '舊', 时: '時', 旷: '曠',
  显: '顯', 晒: '曬', 晓: '曉', 晕: '暈', 暂: '暫', 术: '術', 机: '機', 杀: '殺', 杂: '雜', 权: '權',
  条: '條', 来: '來', 杨: '楊', 杰: '傑', 极: '極', 构: '構', 枪: '槍', 枫: '楓', 柜: '櫃', 标: '標',
  栈: '棧', 栋: '棟', 栏: '欄', 树: '樹', 样: '樣', 档: '檔', 桥: '橋', 检: '檢', 椭: '橢', 楼: '樓',
  荣: '榮', 横: '橫', 樱: '櫻', 欢: '歡', 欧: '歐', 残: '殘', 毁: '毀', 毕: '畢', 气: '氣', 氢: '氫',
  汇: '匯', 汉: '漢', 汤: '湯', 沟: '溝', 没: '沒', 沧: '滄', 沪: '滬', 浅: '淺', 测: '測', 济: '濟',
  浑: '渾', 浓: '濃', 润: '潤', 涨: '漲', 涩: '澀', 渐: '漸', 渔: '漁', 渗: '滲', 温: '溫', 游: '遊',
  湾: '灣', 湿: '濕', 溃: '潰', 满: '滿', 滤: '濾', 滥: '濫', 滨: '濱', 滩: '灘', 潜: '潛', 灭: '滅',
  灯: '燈', 灵: '靈', 灾: '災', 灿: '燦', 炉: '爐', 点: '點', 炼: '煉', 烂: '爛', 烦: '煩', 烧: '燒',
  热: '熱', 爱: '愛', 爷: '爺', 牵: '牽', 牺: '犧', 犹: '猶', 独: '獨', 狭: '狹', 狮: '獅', 狱: '獄',
  猎: '獵', 献: '獻', 环: '環', 现: '現', 玛: '瑪', 琐: '瑣', 瑶: '瑤', 电: '電', 画: '畫', 畅: '暢',
  疗: '療', 疯: '瘋', 盘: '盤', 监: '監', 盖: '蓋', 盗: '盜', 睁: '睜', 瞩: '矚', 矫: '矯', 矿: '礦',
  码: '碼', 砖: '磚', 砚: '硯', 砾: '礫', 础: '礎', 硕: '碩', 确: '確', 碱: '鹼', 礼: '禮', 祯: '禎',
  离: '離', 种: '種', 积: '積', 称: '稱', 税: '稅', 稳: '穩', 穷: '窮', 窃: '竊', 窍: '竅', 竞: '競',
  笔: '筆', 笼: '籠', 筑: '築', 筹: '籌', 签: '簽', 简: '簡', 篮: '籃', 类: '類', 粮: '糧', 系: '係',
  紧: '緊', 纠: '糾', 红: '紅', 纤: '纖', 约: '約', 级: '級', 纪: '紀', 纬: '緯', 纯: '純', 纲: '綱',
  纳: '納', 纵: '縱', 纷: '紛', 纸: '紙', 纹: '紋', 纺: '紡', 纽: '紐', 线: '線', 练: '練', 组: '組',
  细: '細', 织: '織', 终: '終', 绊: '絆', 绍: '紹', 绎: '繹', 经: '經', 绑: '綁', 结: '結', 绕: '繞',
  绘: '繪', 给: '給', 绚: '絢', 络: '絡', 绝: '絕', 统: '統', 绢: '絹', 绣: '繡', 继: '繼', 绩: '績',
  绪: '緒', 续: '續', 绳: '繩', 维: '維', 绵: '綿', 绸: '綢', 综: '綜', 绿: '綠', 缓: '緩', 编: '編',
  缘: '緣', 缩: '縮', 网: '網', 罗: '羅', 罚: '罰', 罢: '罷', 翘: '翹', 职: '職', 联: '聯', 聪: '聰',
  肃: '肅', 肤: '膚', 肾: '腎', 肿: '腫', 胀: '脹', 胆: '膽', 胜: '勝', 胶: '膠', 脉: '脈', 脏: '臟',
  脑: '腦', 脚: '腳', 脱: '脫', 脸: '臉', 腾: '騰', 腻: '膩', 舍: '捨', 舰: '艦', 艳: '豔', 艺: '藝',
  节: '節', 苍: '蒼', 苏: '蘇', 范: '範', 茧: '繭', 荐: '薦', 药: '藥', 莱: '萊', 莲: '蓮', 获: '獲',
  莹: '瑩', 蓝: '藍', 虚: '虛', 虫: '蟲', 虽: '雖', 蚀: '蝕', 蜡: '蠟', 补: '補', 衬: '襯', 装: '裝',
  裤: '褲', 见: '見', 观: '觀', 规: '規', 览: '覽', 觉: '覺', 触: '觸', 誉: '譽', 计: '計', 订: '訂',
  认: '認', 讨: '討', 让: '讓', 训: '訓', 议: '議', 讯: '訊', 记: '記', 讲: '講', 许: '許', 论: '論',
  设: '設', 访: '訪', 证: '證', 评: '評', 识: '識', 诉: '訴', 诊: '診', 词: '詞', 译: '譯', 试: '試',
  诗: '詩', 诚: '誠', 话: '話', 询: '詢', 该: '該', 详: '詳', 语: '語', 误: '誤', 说: '說', 请: '請',
  诸: '諸', 诺: '諾', 读: '讀', 课: '課', 谁: '誰', 调: '調', 谅: '諒', 谈: '談', 谊: '誼', 谋: '謀',
  谐: '諧', 谓: '謂', 谜: '謎', 谢: '謝', 谨: '謹', 谱: '譜', 贝: '貝', 负: '負', 贡: '貢', 财: '財',
  责: '責', 贤: '賢', 败: '敗', 账: '帳', 货: '貨', 质: '質', 贫: '貧', 购: '購', 贴: '貼', 贵: '貴',
  贷: '貸', 贸: '貿', 费: '費', 贺: '賀', 资: '資', 赋: '賦', 赏: '賞', 赐: '賜', 赔: '賠', 赖: '賴',
  赚: '賺', 赛: '賽', 赞: '讚', 赠: '贈', 赢: '贏', 赶: '趕', 趋: '趨', 跃: '躍', 车: '車', 轨: '軌',
  轩: '軒', 转: '轉', 轮: '輪', 软: '軟', 轰: '轟', 轻: '輕', 载: '載', 较: '較', 辅: '輔', 辆: '輛',
  辈: '輩', 辉: '輝', 辑: '輯', 输: '輸', 辞: '辭', 辩: '辯', 边: '邊', 辽: '遼', 达: '達', 迁: '遷',
  过: '過', 迈: '邁', 运: '運', 还: '還', 这: '這', 进: '進', 远: '遠', 违: '違', 连: '連', 迟: '遲',
  适: '適', 选: '選', 逊: '遜', 递: '遞', 逻: '邏', 遗: '遺', 邮: '郵', 邻: '鄰', 郁: '鬱', 酿: '釀',
  释: '釋', 里: '裡', 针: '針', 钉: '釘', 钟: '鐘', 钢: '鋼', 钥: '鑰', 钩: '鉤', 钮: '鈕', 钱: '錢',
  钻: '鑽', 铁: '鐵', 铃: '鈴', 铅: '鉛', 铜: '銅', 铝: '鋁', 铭: '銘', 银: '銀', 铸: '鑄', 铺: '鋪',
  链: '鏈', 销: '銷', 锁: '鎖', 锋: '鋒', 锐: '銳', 错: '錯', 锡: '錫', 锦: '錦', 键: '鍵', 镇: '鎮',
  镜: '鏡', 长: '長', 门: '門', 闪: '閃', 闭: '閉', 闯: '闖', 闲: '閒', 间: '間', 闷: '悶', 闸: '閘',
  闹: '鬧', 闻: '聞', 阁: '閣', 阅: '閱', 阳: '陽', 阴: '陰', 阵: '陣', 阶: '階', 际: '際', 陆: '陸',
  陈: '陳', 险: '險', 随: '隨', 隐: '隱', 难: '難', 雾: '霧', 霉: '黴', 静: '靜', 韦: '韋', 韧: '韌',
  韩: '韓', 韵: '韻', 页: '頁', 顶: '頂', 项: '項', 顺: '順', 须: '須', 顾: '顧', 顿: '頓', 颁: '頒',
  颂: '頌', 预: '預', 领: '領', 频: '頻', 颗: '顆', 题: '題', 颜: '顏', 额: '額', 颠: '顛', 风: '風',
  飘: '飄', 飞: '飛', 饭: '飯', 饮: '飲', 饰: '飾', 饱: '飽', 馆: '館', 马: '馬', 驱: '驅', 驶: '駛',
  驻: '駐', 驾: '駕', 验: '驗', 骑: '騎', 骚: '騷', 骤: '驟', 鱼: '魚', 鲜: '鮮', 鸟: '鳥', 鸣: '鳴',
  鸿: '鴻', 鹅: '鵝', 麦: '麥', 黄: '黃', 齐: '齊', 齿: '齒', 龄: '齡', 龙: '龍', 龟: '龜',
};

export function toTraditionalChinese(text: string): string {
  if (!/[\u4e00-\u9fa5]/.test(text)) return text;
  let out = text;
  for (const [s, t] of TW_TERM_PAIRS) {
    if (out.includes(s)) {
      out = out.split(s).join(t);
    }
  }
  let res = '';
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    res += S2T_CHAR_MAP[ch] ?? ch;
  }
  return res;
}

/**
 * Comprehensive UI Chrome Dictionary (Exact Match) -> [English, CN/EN Mixed]
 * Covers Sidebar, TopBar, SettingsModal, Palettes, StickyNotes, Kanban, Overview, Editor, MindMap, AI Assistant, Dialogs.
 */
const UI_PHRASES: Record<string, [string, string]> = {
  // Brand & TopBar
  '随记': ['Suiji', 'Suiji 随记'],
  '参考板': ['Ref Board', 'Ref 参考板'],
  'AI 助手': ['AI Copilot', 'AI 助手'],
  '搜索': ['Search', 'Search 搜索'],
  '搜索 Ctrl+K': ['Search Ctrl+K', 'Search Ctrl+K'],
  '设置': ['Settings', 'Settings 设置'],
  '偏好设置': ['Preferences', 'Settings 偏好设置'],
  '回收站': ['Trash', 'Trash 回收站'],
  '大纲': ['Outline', 'Outline 大纲'],
  '实时分屏': ['Split View', 'Split 分屏'],
  '分屏': ['Split', 'Split 分屏'],
  '思维导图': ['Mind Map', 'MindMap 导图'],
  '导图': ['Mind Map', 'Map 导图'],
  '自由画板': ['Canvas', 'Canvas 画板'],
  '画板': ['Canvas', 'Canvas 画板'],
  '演示模式': ['Present', 'Present 演示'],
  '全屏专注': ['Focus', 'Focus 专注'],
  '退出全屏': ['Exit Fullscreen', 'Exit 退出全屏'],
  '窗口置顶': ['Pin Window', 'Pin 置顶'],
  '取消置顶': ['Unpin', 'Unpin 取消置顶'],
  '截屏': ['Screenshot', 'Snip 截屏'],
  '贴图': ['Pin Image', 'Pin 贴图'],
  '撤回': ['Undo', 'Undo 撤回'],
  '重做': ['Redo', 'Redo 重做'],
  '导出': ['Export', 'Export 导出'],
  '导入': ['Import', 'Import 导入'],
  '分享': ['Share', 'Share 分享'],
  '更多': ['More', 'More 更多'],
  '收起': ['Collapse', 'Collapse 收起'],
  '展开': ['Expand', 'Expand 展开'],
  '保存': ['Save', 'Save 保存'],
  '已保存': ['Saved', 'Saved 已保存'],
  '保存中': ['Saving…', 'Saving…'],

  // Sidebar Navigation & Tree
  '智能创建': ['AI Studio', 'AI 智能创建'],
  '助手': ['Copilot', 'Copilot'],
  '便利贴速记': ['Sticky Notes', 'Notes 便利贴'],
  '项目看板与排期': ['Projects & Timeline', 'Board 项目看板'],
  '页面关系图': ['Knowledge Graph', 'Graph 关系图'],
  '模板中心': ['Templates', 'Templates 模板'],
  '密码管理': ['Vault', 'Vault 密码管理'],
  '黑胶唱片工坊': ['Vinyl Studio', 'Vinyl 黑胶工坊'],
  '最近编辑': ['Recent', 'Recent 最近'],
  '星标收藏': ['Starred', 'Starred 星标'],
  '我的文档': ['My Docs', 'Docs 我的文档'],
  '全部文档': ['All Docs', 'All 全部文档'],
  '自由排序': ['Manual', 'Manual 自由排序'],
  '自由排序（支持拖拽）': ['Manual (Drag & Drop)', 'Manual 自由排序'],
  '按名称 A → Z': ['Name A → Z', 'Name A → Z'],
  '按名称 Z → A': ['Name Z → A', 'Name Z → A'],
  '按最近修改': ['Last Modified', 'Modified 最近修改'],
  '按创建时间': ['Date Created', 'Created 创建时间'],
  '新建文档': ['New Doc', 'New 新建文档'],
  '新建文件夹': ['New Folder', 'New 新建文件夹'],
  '导入文件': ['Import File', 'Import 导入文件'],
  '输入文件夹名...': ['Folder name...', 'Folder 文件夹名...'],
  '无标题文档': ['Untitled', 'Untitled 无标题'],
  '重命名': ['Rename', 'Rename 重命名'],
  '复制文档': ['Duplicate', 'Duplicate 复制'],
  '移入回收站': ['Move to Trash', 'Trash 移入回收站'],
  '永久删除': ['Delete Forever', 'Delete 永久删除'],
  '还原文档': ['Restore', 'Restore 还原'],
  '清空回收站': ['Empty Trash', 'Empty 清空回收站'],
  '侧栏预览': ['Side Preview', 'Preview 侧栏预览'],
  '设为星标': ['Star', 'Star 星标'],
  '取消星标': ['Unstar', 'Unstar 取消星标'],
  '标签颜色': ['Tag Color', 'Color 标签色'],
  '分类标签': ['Category', 'Category 分类'],

  // Settings Modal — Headers, Tabs, Appearance, Palettes
  '恢复默认': ['Reset', 'Reset 恢复默认'],
  '重置': ['Reset', 'Reset 重置'],
  '重置全部偏好设置': ['Reset All Preferences', 'Reset 重置全部偏好'],
  '重置偏好并重新引导': ['Reset & Restart Tour', 'Reset 重置并引导'],
  '确认重置': ['Confirm Reset', 'Confirm 确认重置'],
  '取消': ['Cancel', 'Cancel 取消'],
  '确认': ['Confirm', 'Confirm 确认'],
  '确定': ['OK', 'OK 确定'],
  '关闭': ['Close', 'Close 关闭'],
  '完成': ['Done', 'Done 完成'],
  '外观与主题': ['Appearance', 'Theme 外观与主题'],
  '编辑器与排版': ['Editor & Layout', 'Editor 排版'],
  '快捷键设置': ['Shortcuts', 'Shortcuts 快捷键'],
  'AI 模型与 API': ['AI & API', 'AI & API'],
  '成就与典藏': ['Achievements', 'Badges 成就'],
  '数据与更新': ['Data & Updates', 'Data 数据与更新'],
  '反馈与支持': ['Feedback', 'Feedback 反馈'],
  '关于随记': ['About Suiji', 'About 关于随记'],
  '手机与触控': ['Mobile & Touch', 'Mobile 触控'],
  '平板与触控': ['Tablet & Touch', 'Tablet 触控'],
  '界面明暗模式': ['Color Mode', 'Mode 界面明暗'],
  '极简浅色': ['Light', 'Light 极简浅色'],
  '护眼深色': ['Dark', 'Dark 护眼深色'],
  '整体 UI 美学配色方案': ['UI Aesthetic Palettes', 'Palettes UI 配色方案'],
  '极简黑白': ['Minimal B&W', 'Minimal 极简黑白'],
  '杂志高对比': ['Editorial Contrast', '高对比'],
  '苹果蔚蓝': ['Apple Blue', 'Apple 苹果蔚蓝'],
  '原生清爽': ['Crisp Native', '原生清爽'],
  '暖纸书房': ['Warm Study', 'Study 暖纸书房'],
  '温润书卷': ['Cozy Paper', '温润书卷'],
  '极客靛蓝': ['Studio Indigo', 'Indigo 极客靛蓝'],
  '现代工作室': ['Modern Studio', '现代工作室'],
  '京都抹茶': ['Kyoto Matcha', 'Matcha 京都抹茶'],
  '自然护眼': ['Calm Green', '自然护眼'],
  '雾岩灰蓝': ['Slate Mist', 'Slate 雾岩灰蓝'],
  '低饱和默认': ['Muted Default', '低饱和默认'],
  '鼠尾草青': ['Sage Mist', 'Sage 鼠尾草青'],
  '低饱和高明': ['Airy Muted', '低饱和高明'],
  '暖陶燕麦': ['Warm Oat', 'Oat 暖陶燕麦'],
  '低饱和暖调': ['Warm Muted', '低饱和暖调'],
  '暮雾丁香': ['Dusk Lilac', 'Lilac 暮雾丁香'],
  '低饱和柔和': ['Soft Muted', '低饱和柔和'],
  '极简石墨': ['Graphite', 'Graphite 极简石墨'],
  '中性极简': ['Neutral Minimal', '中性极简'],
  '晴空明蓝': ['Clear Azure', 'Azure 晴空明蓝'],
  '清晰明快': ['Crisp & Bright', '清晰明快'],
  '珊瑚晚霞': ['Coral Sunset', 'Coral 珊瑚晚霞'],
  '明快暖色': ['Warm Vibrant', '明快暖色'],
  '根目录文档': ['Root Docs', 'Root 根目录文档'],
  '一键自动分类': ['Auto-Categorize', 'Auto 自动分类'],
  '全局智能调板自定义外观': ['Spotlight Palette Appearance', 'Spotlight 智能调板外观'],
  '液态玻璃': ['Liquid Glass', 'Liquid 液态玻璃'],
  '极简纯白': ['Pure White', 'White 极简纯白'],
  '柔光玻璃': ['Soft Glass', 'Soft 柔光玻璃'],
  '极光高亮边': ['Aurora Glow', 'Aurora 极光高亮边'],
  '深邃曜石': ['Obsidian Dark', 'Obsidian 深邃曜石'],
  '面板透明度': ['Panel Opacity', 'Opacity 面板透明度'],
  '卡片圆角': ['Corner Radius', 'Radius 卡片圆角'],
  '外描边粗细': ['Border Width', 'Border 外描边粗细'],
  '默认输入行数': ['Default Input Rows', 'Rows 默认行数'],
  '顶部高亮边': ['Top Highlight', 'Top 顶部高亮边'],
  '柔光玻璃质感': ['Soft Glass Sheen', 'Sheen 柔光质感'],
  '描边色': ['Border', '描边色'],
  '高亮光色': ['Glow', '高亮光色'],
  '调板底色': ['Surface', '调板底色'],
  '阴影': ['Shadow', 'Shadow 阴影'],
  '无': ['None', '无'],
  '轻柔': ['Soft', '轻柔'],
  '标准': ['Medium', '标准'],
  '立体': ['Deep', '立体'],
  '智能操控': ['Smart Control', 'Smart 智能操控'],
  '新建大纲': ['New Outline', 'Outline 新建大纲'],
  '贴便利贴': ['Add Sticky', 'Sticky 贴便利贴'],
  '加入看板': ['Add to Board', 'Board 加入看板'],
  '输入想法、修改已有大纲，或让 AI 操控随记任意功能...': [
    'Type an idea, edit an outline, or let AI control Suiji…',
    '输入想法、修改大纲，或让 AI 操控随记…',
  ],
  '输入想法、修改大纲，或让 AI 操控随记…': [
    'Type an idea, edit an outline, or let AI control Suiji…',
    '输入想法、修改大纲，或让 AI 操控随记…',
  ],
  '关闭主窗口时的行为': ['When Closing Main Window', 'Close 关闭窗口行为'],
  '最小化到托盘': ['Minimize to Tray', 'Tray 最小化到托盘'],
  '每次询问': ['Ask Every Time', 'Ask 每次询问'],
  '直接退出应用': ['Quit App', 'Quit 直接退出'],
  '自定义色盘': ['Custom Palette', 'Custom 自定义色盘'],
  '自定义调色盘': ['Custom Color Palette', 'Custom 自定义调色盘'],
  '全局色彩饱和度': ['Global Color Saturation', 'Saturation 色彩饱和度'],
  '文件标注色板': ['File Tag Color Scheme', 'Tag 色板'],
  '莫兰迪低饱和': ['Morandi Muted', 'Morandi 莫兰迪'],
  '苹果原生鲜明': ['Apple Vivid', 'Apple 原生鲜明'],
  '日系手账马卡龙': ['Japanese Macaron', 'Macaron 马卡龙'],
  '复古杂志墨色': ['Editorial Ink', 'Editorial 复古墨色'],
  '柔和耐看': ['Soft & Calm', '柔和耐看'],
  '高辨识度': ['High Clarity', '高辨识度'],
  '清透柔和': ['Fresh Pastel', '清透柔和'],
  '沉稳浓郁': ['Rich & Classic', '沉稳浓郁'],
  '窗口毛玻璃材质': ['Window Glass Material', 'Glass 窗口材质'],
  '窗口透明度': ['Window Opacity', 'Opacity 窗口透明度'],
  '纸张纤维纹理': ['Paper Texture', 'Paper 纸张纹理'],
  '写作纸张背景': ['Writing Paper Background', 'Paper 写作纸张'],
  '自定义背景图': ['Custom Background Image', 'Background 背景图'],
  '全界面应用字体': ['Apply Font Globally', 'Global Font 全局字体'],
  '整体软件字号 / UI 缩放': ['UI Scale & Font Size', 'UI Scale 软件缩放'],
  '版心宽度': ['Content Width', 'Width 版心宽度'],
  '窄': ['Narrow', 'Narrow 窄'],
  '中': ['Medium', 'Medium 中'],
  '宽': ['Wide', 'Wide 宽'],
  '全宽': ['Full', 'Full 全宽'],
  '检查更新': ['Check Updates', 'Updates 检查更新'],
  '打开数据目录': ['Open Data Folder', 'Data 打开数据目录'],
  '更改数据目录': ['Change Data Folder', 'Change 更改目录'],
  '导出整库迁移包': ['Export Backup Pack', 'Export 导出迁移包'],
  '导入迁移包': ['Import Backup Pack', 'Import 导入迁移包'],
  '重新运行新手引导': ['Restart Onboarding', 'Tour 重新引导'],

  // Sticky Notes View & Context Menu & Share Card
  '便利贴墙': ['Note Wall', 'Wall 便利贴墙'],
  '待办清单': ['Checklist', 'Todo 待办清单'],
  '搜索便利贴 (Ctrl+F)...': ['Search notes (Ctrl+F)...', 'Search 搜索便利贴...'],
  '整理排版': ['Arrange', 'Arrange 整理'],
  '浮动速记窗': ['Quick Float', 'Float 速记窗'],
  '贴一张便利贴': ['New Note', '+ 便利贴'],
  '切换手账纸样式': ['Paper Style', 'Style 手账纸样式'],
  '苹果备忘': ['Apple Note', 'Apple 备忘'],
  '磨砂玻璃': ['Frosted Glass', 'Glass 磨砂'],
  '极简卡片': ['Minimal Card', 'Minimal 卡片'],
  '拍立得': ['Polaroid', 'Polaroid 拍立得'],
  '方框清单': ['Box Checklist', 'Box 清单'],
  '极简备忘': ['Clean Memo', 'Memo 备忘'],
  '圆点待办': ['Dot Todo', 'Dot 待办'],
  '横线信纸': ['Lined Paper', 'Lined 信纸'],
  '标题方框': ['Header Box', 'Header 方框'],
  '一周计划': ['Weekly Plan', 'Weekly 周计划'],
  '波浪便签': ['Wavy Note', 'Wavy 波浪'],
  '黑胶卡片': ['Vinyl Card', 'Vinyl 黑胶'],
  '纸张色调': ['Paper Tint', 'Tint 纸张色调'],
  '自选': ['Custom', 'Custom 自选'],
  '生成随记分享卡片图': ['Generate Share Card', 'Share 生成分享卡片图'],
  '随记分享卡片': ['Suiji Share Card', 'Share 随记分享卡片'],
  '复制图片': ['Copy Image', 'Copy 复制图片'],
  '保存为 PNG 文件': ['Save as PNG', 'Save 保存 PNG'],
  '已复制图片到剪贴板': ['Copied to clipboard', 'Copied 已复制到剪贴板'],
  '已保存为 PNG 文件': ['Saved as PNG', 'Saved 已保存为 PNG'],
  '复制失败，请尝试保存为文件': ['Copy failed — try saving as PNG', '复制失败，请保存文件'],
  '转为正式大纲文档': ['Convert to Outline Doc', 'Doc 转为大纲文档'],
  '推送到项目看板排期': ['Send to Project Board', 'Board 推送到看板'],
  '删除便利贴': ['Delete Note', 'Delete 删除便利贴'],
  '在此处贴一张随机便利贴': ['Add Random Note Here', '+ 随机便利贴'],
  '或选择指定手账样式创建': ['Or pick a paper style', '选择手账样式'],
  '自动整理所有便利贴': ['Auto-Arrange All Notes', 'Arrange 自动整理'],

  // Documents Overview
  '网格': ['Grid', 'Grid 网格'],
  '画廊': ['Gallery', 'Gallery 画廊'],
  '表格': ['Table', 'Table 表格'],
  '列表': ['List', 'List 列表'],
  'AI 创建': ['AI Create', 'AI 创建'],
  '全部标签': ['All Tags', 'All 全部标签'],
  '批选': ['Select', 'Select 批选'],
  '取消批选': ['Cancel', 'Cancel 取消'],
  '置顶': ['Pin', 'Pin 置顶'],

  // Project Board & Timeline & Calendar
  '看板': ['Kanban', 'Kanban 看板'],
  '时间轴': ['Timeline', 'Timeline 时间轴'],
  '日历': ['Calendar', 'Calendar 日历'],
  '今天': ['Today', 'Today 今天'],
  '新建任务': ['New Task', '+ 新建任务'],
  '选题灵感': ['Ideas', 'Ideas 选题灵感'],
  '进行中': ['In Progress', 'Active 进行中'],
  '待发布': ['Review', 'Review 待发布'],
  '已完成': ['Done', 'Done 已完成'],

  // AI Assistant Drawer
  'Hi，你想让我帮你做什么？': ['Hi, how can I help you today?', 'Hi，有什么可以帮你？'],
  '输入 @ 引用文档，或挂载本地目录 / 贴入路径，把 Obsidian 等笔记库整理进随记': [
    'Type @ to reference notes, or mount a local folder / Obsidian vault to organize into Suiji',
    '输入 @ 引用文档，或挂载本地目录 / Obsidian 库整理进随记',
  ],
  '帮我读取本地 Obsidian 笔记库并分类整理进随记': [
    'Scan my local Obsidian vault and organize it into Suiji',
    '读取本地 Obsidian 笔记库并整理进随记',
  ],
  '提炼这篇文档的要点': ['Summarize key points of this note', '提炼这篇文档的要点'],
  '整理这篇文档的层级并直接优化写入': [
    'Restructure and optimize this outline directly',
    '整理文档层级并直接优化写入',
  ],
  '根据这篇文档帮我拆解 3 个任务加入项目看板排期': [
    'Break this note into 3 tasks and add to Project Board',
    '拆解 3 个任务加入项目看板排期',
  ],
  '添加本地内容给 AI': ['Attach Local Content', 'Attach 添加本地内容'],
  '挂载本地文件夹 / 笔记库': ['Mount Local Folder / Vault', 'Mount 挂载本地目录'],
  'Obsidian / Notion / Logseq / 本地目录': [
    'Obsidian / Notion / Logseq / Local Folder',
    'Obsidian / Notion / Logseq',
  ],
  '上传图片': ['Upload Image', 'Image 上传图片'],
  'PNG / JPG / WebP 识图分析': ['PNG / JPG / WebP vision analysis', 'PNG / JPG / WebP 识图'],
  '上传文档': ['Upload Document', 'Doc 上传文档'],
  'Word / PDF / Markdown / TXT': ['Word / PDF / Markdown / TXT', 'Word / PDF / MD / TXT'],
  '上传音频': ['Upload Audio', 'Audio 上传音频'],
  'MP3 / WAV / M4A 自动转文字': ['MP3 / WAV / M4A auto-transcribe', 'MP3 / WAV / M4A 转文字'],
  '上传视频': ['Upload Video', 'Video 上传视频'],
  'MP4 / MOV / MKV 提取语音分析': ['MP4 / MOV / MKV extract speech', 'MP4 / MOV / MKV 语音分析'],
  '执行': ['Run', 'Run 执行'],
  '已执行': ['Applied', 'Done 已执行'],
  '导入中': ['Importing', 'Importing…'],
  'AI 正在思考…': ['AI is thinking…', 'AI 思考中…'],
  '当前内容由自定义模型生成，支持直接应用操作并随时撤销': [
    'Generated by your configured model · Actions can be undone anytime',
    '由自定义模型生成 · 支持应用与随时撤销',
  ],
  '由自定义模型生成，支持直接操作文档与随时撤销': [
    'Generated by your configured model · Undo anytime',
    '由自定义模型生成 · 支持随时撤销',
  ],
  '输入 @ 引用笔记、贴入本地路径或挂载 Obsidian 文件夹整理进随记…': [
    'Type @ to cite notes, paste a local path, or mount an Obsidian vault…',
    '输入 @ 引用笔记、贴入路径或挂载 Obsidian 库…',
  ],
  '搜索文档或文件夹名...': ['Search docs or folders...', 'Search 搜索文档或文件夹...'],
  '语音识别引擎': ['Speech Engine', 'ASR 语音识别引擎'],
  '麦克风设备': ['Microphone', 'Mic 麦克风设备'],
  '系统默认麦克风': ['System Default Mic', 'Default 系统默认麦克风'],
  '开启新对话': ['New Chat', 'New 开启新对话'],
  '配置多 API 渠道与模型': ['Configure API Providers & Models', 'API 配置渠道与模型'],
  '关闭 AI 助手': ['Close AI Copilot', 'Close 关闭 AI 助手'],
};

const PATTERN_RULES: ReadonlyArray<{
  re: RegExp;
  en: (...args: string[]) => string;
  mixed: (...args: string[]) => string;
}> = [
  {
    re: /^回收站\s*\((\d+)\)$/,
    en: (_m, n) => `Trash (${n})`,
    mixed: (_m, n) => `Trash 回收站 (${n})`,
  },
  {
    re: /^全部文档\s*\((\d+)\)$/,
    en: (_m, n) => `All Docs (${n})`,
    mixed: (_m, n) => `All 全部文档 (${n})`,
  },
  {
    re: /^一键全部执行\s*\((\d+)\)$/,
    en: (_m, n) => `Run All (${n})`,
    mixed: (_m, n) => `Run All 一键执行 (${n})`,
  },
  {
    re: /^置顶\s*·\s*(.+)$/,
    en: (_m, d) => `Pinned · ${d}`,
    mixed: (_m, d) => `Pinned · ${d}`,
  },
  {
    re: /^已切换界面语言：(.+)$/,
    en: (_m, l) => `Language switched: ${l}`,
    mixed: (_m, l) => `Language 已切换：${l}`,
  },
  {
    re: /^已选中\s*(\d+)\s*项$/,
    en: (_m, n) => `${n} selected`,
    mixed: (_m, n) => `${n} 项已选中`,
  },
  {
    re: /^共\s*(\d+)\s*篇文档$/,
    en: (_m, n) => `${n} docs`,
    mixed: (_m, n) => `${n} 篇文档`,
  },
];

export function translateUiString(raw: string, lang: AppLanguage): string {
  if (lang === 'zh-CN' || !raw) return raw;
  const trimmed = raw.trim();
  if (!trimmed) return raw;

  if (lang === 'zh-TW') {
    return toTraditionalChinese(raw);
  }

  const leading = raw.slice(0, raw.indexOf(trimmed));
  const trailing = raw.slice(raw.indexOf(trimmed) + trimmed.length);

  const exact = UI_PHRASES[trimmed];
  if (exact) {
    return `${leading}${lang === 'en' ? exact[0] : exact[1]}${trailing}`;
  }

  for (const rule of PATTERN_RULES) {
    const m = trimmed.match(rule.re);
    if (m) {
      const replaced = lang === 'en' ? rule.en(...m) : rule.mixed(...m);
      return `${leading}${replaced}${trailing}`;
    }
  }

  return raw;
}

const originalTextMap = new WeakMap<Text, string>();
const lastAppliedTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Map<string, string>>();
const lastAppliedAttrMap = new WeakMap<Element, Map<string, string>>();
const ATTRS_TO_LOCALIZE = ['placeholder', 'title', 'aria-label'] as const;

function isProtectedUserContent(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (cur.hasAttribute('data-no-i18n')) return true;
    const tag = cur.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'PRE') return true;
    if (cur.getAttribute('contenteditable') === 'true') return true;
    if (cur.classList.contains('outline-node-content') || cur.classList.contains('ProseMirror')) return true;
    cur = cur.parentElement;
  }
  return false;
}

function processTextNode(node: Text, lang: AppLanguage) {
  const parent = node.parentElement;
  if (!parent || isProtectedUserContent(parent)) return;
  if (parent.tagName === 'TEXTAREA' || parent.tagName === 'INPUT') return;

  const currentVal = node.nodeValue ?? '';
  if (!currentVal.trim()) return;

  let base = originalTextMap.get(node);
  const lastApplied = lastAppliedTextMap.get(node);
  if (base === undefined) {
    // First time seeing this text node
    if (!/[\u4e00-\u9fa5]/.test(currentVal)) return;
    base = currentVal;
    originalTextMap.set(node, base);
  } else if (lastApplied !== undefined && currentVal !== lastApplied) {
    // React genuinely updated the underlying text content (not our previous language output)
    if (/[\u4e00-\u9fa5]/.test(currentVal)) {
      base = currentVal;
      originalTextMap.set(node, base);
    } else {
      originalTextMap.delete(node);
      lastAppliedTextMap.delete(node);
      return;
    }
  }

  const nextVal = translateUiString(base, lang);
  lastAppliedTextMap.set(node, nextVal);
  if (nextVal !== currentVal) {
    node.nodeValue = nextVal;
  }
}

function processElementAttrs(el: Element, lang: AppLanguage) {
  if (el.hasAttribute('data-no-i18n')) return;
  let origMap = originalAttrMap.get(el);
  let appliedMap = lastAppliedAttrMap.get(el);
  for (const attr of ATTRS_TO_LOCALIZE) {
    const val = el.getAttribute(attr);
    if (!val) continue;
    let base = origMap?.get(attr);
    const lastApplied = appliedMap?.get(attr);
    if (base === undefined) {
      if (!/[\u4e00-\u9fa5]/.test(val)) continue;
      if (!origMap) {
        origMap = new Map();
        originalAttrMap.set(el, origMap);
      }
      base = val;
      origMap.set(attr, base);
    } else if (lastApplied !== undefined && val !== lastApplied) {
      if (/[\u4e00-\u9fa5]/.test(val)) {
        base = val;
        origMap!.set(attr, base);
      } else {
        origMap!.delete(attr);
        appliedMap?.delete(attr);
        continue;
      }
    }
    const nextVal = translateUiString(base, lang);
    if (!appliedMap) {
      appliedMap = new Map();
      lastAppliedAttrMap.set(el, appliedMap);
    }
    appliedMap.set(attr, nextVal);
    if (nextVal !== val) {
      el.setAttribute(attr, nextVal);
    }
  }
}

function walkAndLocalize(root: Node, lang: AppLanguage) {
  if (root.nodeType === Node.TEXT_NODE) {
    processTextNode(root as Text, lang);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;

  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as Element;
    if (isProtectedUserContent(el)) return;
    processElementAttrs(el, lang);
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let cur: Node | null = walker.nextNode();
  while (cur) {
    if (cur.nodeType === Node.TEXT_NODE) {
      processTextNode(cur as Text, lang);
    } else if (cur.nodeType === Node.ELEMENT_NODE) {
      const el = cur as Element;
      if (!isProtectedUserContent(el)) {
        processElementAttrs(el, lang);
      }
    }
    cur = walker.nextNode();
  }
}

let activeObserver: MutationObserver | null = null;
let currentBridgeLang: AppLanguage = 'zh-CN';
let scheduledNodes = new Set<Node>();
let rafId: number | null = null;

function flushScheduled() {
  rafId = null;
  const nodes = Array.from(scheduledNodes);
  scheduledNodes.clear();
  for (const n of nodes) {
    if (n.isConnected) {
      walkAndLocalize(n, currentBridgeLang);
    }
  }
}

/**
 * Installs / updates the global DOM i18n bridge so switching between zh-CN, zh-TW, en, zh-EN
 * updates the entire application instantaneously without mutating user-written notes.
 */
export function applyGlobalDomLanguage(lang: AppLanguage) {
  if (typeof document === 'undefined') return;
  currentBridgeLang = lang;
  document.documentElement.dataset.lang = lang;
  document.documentElement.lang =
    lang === 'en' ? 'en' : lang === 'zh-TW' ? 'zh-Hant' : 'zh-Hans';

  // Run full pass over document.body (includes portals & modals)
  walkAndLocalize(document.body, lang);

  if (!activeObserver) {
    activeObserver = new MutationObserver((mutations) => {
      if (currentBridgeLang === 'zh-CN') return;
      for (const m of mutations) {
        if (m.type === 'characterData' && m.target) {
          scheduledNodes.add(m.target);
        } else if (m.type === 'childList') {
          m.addedNodes.forEach((n) => scheduledNodes.add(n));
        } else if (m.type === 'attributes' && m.target) {
          scheduledNodes.add(m.target);
        }
      }
      if (scheduledNodes.size > 0 && rafId === null) {
        rafId = requestAnimationFrame(flushScheduled);
      }
    });
    activeObserver.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'title', 'aria-label'],
    });
  }
}
