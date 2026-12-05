/* 破錠 — 静的データ */
window.HData = (function () {
  const TOOLS = [
    { id: "driver", name: "電子ハンマー", term: "パルス打撃", line: "回路ごと叩き割る", cost: 15, pow: 2.4 },
    { id: "bar", name: "デリートハンドガン", term: "単発消去", line: "認証を一撃で抜く", cost: 100, pow: 5.6 },
    { id: "hammer", name: "オーバークロック槌", term: "連続叩き", line: "同じ部位を焼くまで打つ", cost: 1100, pow: 13 },
    { id: "wedge", name: "バッファ楔", term: "オーバーフロー", line: "枠をこじて穴を広げる", cost: 12000, pow: 30 },
    { id: "drill", name: "ルートキットビット", term: "穿孔", line: "一点を根まで穿つ", cost: 130000, pow: 70 },
    { id: "jack", name: "権限ジャッキ", term: "持ち上げ", line: "下から権限をねじ上げる", cost: 1400000, pow: 160 },
    { id: "press", name: "ログ圧搾プレス", term: "辞書圧潰", line: "記録を厚く押し潰す", cost: 20000000, pow: 370 },
    { id: "torch", name: "プラズマカッター", term: "溶断", line: "防御の横を焼き切る", cost: 330000000, pow: 860 },
    { id: "ram", name: "ヒープクラッシュラム", term: "ペイロード", line: "塊ごと画面に叩き込む", cost: 5100000000, pow: 2000 },
    { id: "line", name: "ワイプベルト", term: "連続破砕", line: "破壊手順を流れにする", cost: 75000000000, pow: 4600 },
    { id: "fork", name: "ゼロデイ共振器", term: "共鳴", line: "未修正の弱点を鳴らす", cost: 1000000000000, pow: 10500 },
    { id: "crew", name: "マルウェアRPG", term: "ルート化", line: "根から画面を吹き飛ばす", cost: 14000000000000, pow: 24000 },
  ];

  const TIER_NAMES = {
    driver: ["高出力ヘッド", "二重コイル", "放熱槽", "固定台", "重撃コア"],
    bar: ["拡張マガジン", "消去弾", "レーザー照準", "貫通弾", "一点消去"],
    hammer: ["冷却ユニット", "加重ヘッド", "連打モータ", "過負荷ヘッド", "焼付き槌"],
    wedge: ["薄刃", "返し刃", "三段楔", "打込ガイド", "深打ち"],
    drill: ["硬化ビット", "冷却噴射", "二段ドリル", "定盤固定", "芯まで"],
    jack: ["広い受台", "長ストローク", "同期ポンプ", "門型架台", "門越え"],
    press: ["厚板プレート", "加熱板", "二段圧", "圧送", "圧潰板"],
    torch: ["細い炎", "酸素増量", "円弧ノズル", "走行台車", "白熱"],
    ram: ["鉄帯補強", "長い吊り", "二連ラム", "レール走行", "貫通頭"],
    line: ["追加ベルト", "二列化", "破砕加速", "二段刃", "全断"],
    fork: ["長柄", "可変ピッチ", "増幅錘", "固定クランプ", "過共振"],
    crew: ["二連装", "誘導弾", "拡散弾頭", "炸裂弾", "根まで"],
  };

  const SCREEN_UI = [
    { id: "signal", name: "電波表示", el: "uiSignal", w: 0.75 },
    { id: "battery", name: "電池", el: "uiBattery", w: 0.9 },
    { id: "clock", name: "時計", el: "clock_hero", w: 2.1 },
    { id: "notif0", name: "通知欄", el: "uiNotifLabel", w: 0.55 },
    { id: "notif1", name: "メッセージ", el: "uiCard0", w: 1.05 },
    { id: "notif2", name: "メール", el: "uiCard1", w: 1 },
    { id: "notif3", name: "カレンダー", el: "uiCard2", w: 1 },
    { id: "flash", name: "ライト", el: "flashlight", w: 1.15 },
    { id: "camera", name: "カメラ", el: "camera", w: 1.15 },
  ];

  const TIERS = [
    { at: 1, mult: 2, costMul: 12 },
    { at: 10, mult: 2, costMul: 55 },
    { at: 25, mult: 2, costMul: 240 },
    { at: 50, mult: 2, costMul: 1100 },
    { at: 100, mult: 2, costMul: 4800 },
  ];

  const UPGRADES = [
    { id: "gloves", name: "滑り止め手袋", desc: "打撃 ×2。素手でも滑らない", cost: 40, req: { clicks: 25 }, fx: { click: 2 } },
    { id: "gloves2", name: "二重の革", desc: "打撃 ×2。掌が疲れない", cost: 700, req: { have: "gloves" }, fx: { click: 2 } },
    { id: "angle", name: "こじり角度", desc: "長押し ×2。力の入り方が変わる", cost: 1800, req: { clicks: 80 }, fx: { pry: 2 } },
    { id: "scaffold", name: "足場", desc: "長押し ×1.8。体を預けられる", cost: 18000, req: { clears: 3 }, fx: { pry: 1.8 } },
    { id: "weight", name: "重心", desc: "部位破壊の報酬 ×2", cost: 6000, req: { parts: 6 }, fx: { part: 2 } },
    { id: "rhythm", name: "拍の型", desc: "コンボ上限 +4", cost: 9000, req: { clicks: 200 }, fx: { comboAdd: 4 } },
    { id: "oil", name: "潤滑スプレー", desc: "全体 ×1.5。きしみが減る", cost: 25000, req: { clears: 2 }, fx: { global: 1.5 } },
    { id: "battery", name: "予備電池", desc: "画面照射 ×1.45", cost: 35000, req: { clears: 2 }, fx: { flash: 1.45 } },
    { id: "lamp", name: "作業灯", desc: "武装の打撃 ×1.3。打ち所が見える", cost: 50000, req: { tool: "driver", n: 1 }, fx: { cps: 1.3 } },
    { id: "read", name: "残像解析", desc: "画面破片の報酬 ×1.35", cost: 80000, req: { clears: 3 }, fx: { uiPart: 1.35 } },
    { id: "fulcrum", name: "支点ブロック", desc: "打撃 ×3。てこの位置が決まる", cost: 200000, req: { clears: 4 }, fx: { click: 3 } },
    { id: "lens", name: "接写レンズ", desc: "カメラ部位への手打撃 ×2", cost: 350000, req: { clears: 4 }, fx: { uiClick: 2 } },
    { id: "fatigue", name: "金属疲労", desc: "これからの耐久 ×0.9", cost: 700000, req: { clears: 5 }, fx: { hp: 0.9 } },
    { id: "night", name: "夜間模式", desc: "留守の効率 ×1.45", cost: 1200000, req: { clears: 6 }, fx: { offline: 1.45 } },
    { id: "thick", name: "厚手の掌", desc: "打撃 ×2", cost: 3000000, req: { clears: 7 }, fx: { click: 2 } },
    { id: "resonance", name: "残響", desc: "コンボの効き ×1.35", cost: 8000000, req: { clears: 8 }, fx: { comboPow: 1.35 } },
    { id: "bothhands", name: "両手", desc: "打撃 ×2.5", cost: 20000000, req: { clears: 9 }, fx: { click: 2.5 } },
    { id: "pressbook", name: "増補版", desc: "ログ圧搾プレスの打撃 ×2", cost: 400000000, req: { tool: "press", n: 1 }, fx: { tool: "press", mult: 2 } },
    { id: "genstudy", name: "世代研究", desc: "耐久 ×0.82。次の世代の癖が見える", cost: 80000000000, req: { gen: 1 }, fx: { hp: 0.82 } },
    { id: "decompose", name: "完全分解", desc: "部位報酬 ×3", cost: 800000000000, req: { clears: 12 }, fx: { part: 3 } },
    { id: "rootknow", name: "根の知識", desc: "全体 ×3", cost: 2000000000000, req: { clears: 12 }, fx: { global: 3 } },
    { id: "inert", name: "慣性の槌", desc: "武装の打撃 ×2", cost: 50000000000000, req: { clears: 20 }, fx: { cps: 2 } },
    { id: "fingertip", name: "指先の記憶", desc: "打撃 ×4", cost: 50000000000000, req: { clears: 20 }, fx: { click: 4 } },
    { id: "crown", name: "王冠ビット", desc: "全体 ×2。最も深い穴の形", cost: 1000000000000000, req: { clears: 30 }, fx: { global: 2 } },
  ];

  TIERS.forEach((tier, ti) => {
    TOOLS.forEach((tool) => {
      const prev = ti > 0 ? tool.id + "-t" + TIERS[ti - 1].at : null;
      UPGRADES.push({
        id: tool.id + "-t" + tier.at,
        name: TIER_NAMES[tool.id][ti],
        desc: tool.name + "の打撃 ×" + tier.mult,
        cost: Math.round(tool.cost * tier.costMul),
        req: prev ? { tool: tool.id, n: 1, have: prev } : { tool: tool.id, n: 1 },
        fx: { tool: tool.id, mult: tier.mult },
        tier: true,
      });
    });
  });

  const P = (id, name, w, weak) => ({ id, name, w, weak: !!weak });

  const LAYERS = [
    {
      type: "padlock", name: "南京錠",
      parts: [P("screwL", "左ネジ", 0.7), P("screwR", "右ネジ", 0.7), P("key", "鍵穴", 1), P("shackle", "シャックル", 1.35, true), P("body", "本体", 1.7)],
    },
    {
      type: "keypad", name: "テンキー",
      parts: [
        P("ks", "＊", 0.45), P("kh", "＃", 0.45),
        P("k1", "1", 0.8), P("k2", "2", 0.8), P("k3", "3", 0.8),
        P("k4", "4", 0.85), P("k5", "5", 0.85), P("k6", "6", 0.85),
        P("k7", "7", 0.9), P("k8", "8", 0.9), P("k9", "9", 0.9),
        P("k0", "0", 1.35, true),
      ],
    },
    {
      type: "pattern", name: "パターン",
      parts: [
        P("d0", "上左", 0.8), P("d2", "上右", 0.8), P("d6", "下左", 0.8), P("d8", "下右", 0.8),
        P("d1", "上", 0.9), P("d3", "左", 0.9), P("d5", "右", 0.9), P("d7", "下", 0.9),
        P("d4", "中央", 1.45, true),
      ],
    },
    {
      type: "wax", name: "封蝋",
      parts: [P("link1", "左上の輪", 0.8), P("link2", "左下の輪", 0.8), P("link3", "右上の輪", 0.8), P("link4", "右下の輪", 0.8), P("seal", "封蝋", 2.1, true)],
    },
    {
      type: "wall", name: "防火壁",
      parts: [
        P("b0", "上左", 0.8), P("b1", "上中左", 0.8), P("b2", "上中右", 0.8), P("b3", "上右", 0.8),
        P("b4", "下左", 0.9), P("b5", "下中左", 0.9), P("b6", "下中右", 0.9, true), P("b7", "下右", 0.9),
        P("lintel", "楣", 1.4),
      ],
    },
    {
      type: "dual", name: "二重錠",
      parts: [P("rivet", "リベット", 0.6), P("shackleA", "外シャックル", 1), P("bodyA", "外扉", 1.3), P("shackleB", "内シャックル", 1.1), P("bodyB", "内扉", 1.7, true)],
    },
    {
      type: "dial", name: "ダイヤル",
      parts: [P("pin", "固定ピン", 0.7), P("handle", "ハンドル", 1), P("dial", "ダイヤル", 1.5), P("bolt", "かんぬき", 1.8, true)],
    },
    {
      type: "sand", name: "砂箱",
      parts: [P("slatT", "天板", 0.9), P("slatL", "左板", 1), P("slatR", "右板", 1), P("mini", "小錠", 1.1), P("sand", "中身", 1.6, true)],
    },
    {
      type: "cipher", name: "暗号盤",
      parts: [P("r0", "外輪", 1.1), P("r1", "中輪", 1.15), P("r2", "内輪", 1.2), P("core", "軸", 1.7, true)],
    },
    {
      type: "iris", name: "センサー蓋",
      parts: [
        P("g0", "羽根一", 1), P("g1", "羽根二", 1), P("g2", "羽根三", 1),
        P("g3", "羽根四", 1.15, true), P("g4", "羽根五", 1), P("g5", "羽根六", 1),
      ],
    },
    {
      type: "bolt", name: "中枢ボルト",
      parts: [P("washer", "座金", 0.8), P("thread", "ねじ山", 1.3), P("head", "頭部", 1.8, true)],
    },
    {
      type: "root", name: "根杭",
      parts: [P("soil", "土", 0.9), P("rootlet", "細根", 1), P("collar", "押さえ", 1.2), P("stake", "杭", 1.9, true)],
    },
  ];

  const BASE_HP = [26, 58, 130, 300, 700, 1600, 3800, 9000, 21000, 50000, 120000, 280000];

  const PALETTES = {
    padlock: ["#24386a", "#1a1030", "#12182c", "#070910", "#d7e4ff"],
    keypad: ["#1e3358", "#0e1a30", "#101624", "#070910", "#e8eef8"],
    pattern: ["#2a2060", "#101828", "#141228", "#080912", "#c9b6ff"],
    wax: ["#5a2418", "#2a1408", "#1a100c", "#0c0808", "#ffb089"],
    wall: ["#6a2214", "#2a0c08", "#1a0c0c", "#0c0606", "#ff8a5a"],
    dual: ["#1c2c44", "#101820", "#12161c", "#080a0e", "#d5dde8"],
    dial: ["#3a3018", "#201808", "#16140e", "#0c0a06", "#ffd78a"],
    sand: ["#4a3818", "#241808", "#16110c", "#0c0906", "#f0d2a0"],
    cipher: ["#2a1848", "#140820", "#120c1c", "#08060e", "#e0b0ff"],
    iris: ["#103040", "#081820", "#0c1418", "#06080c", "#9aefff"],
    bolt: ["#401018", "#200810", "#14080c", "#0c0608", "#ff9aa8"],
    root: ["#102818", "#08140c", "#0c120e", "#060806", "#b0e8c0"],
  };

  const MUTATORS = [
    { id: "none", name: "通常", desc: "標準の錠", mark: 1, hp: 1, comboWindow: 900, comboPower: 1, blind: false, extra: false, part: 1 },
    { id: "hard", name: "硬化", desc: "耐久が厚く、痕が多い", mark: 1.8, hp: 2.2, comboWindow: 900, comboPower: 1, blind: false, extra: false, part: 1 },
    { id: "alarm", name: "警報", desc: "コンボの隙が狭い。決まると大きい", mark: 1.55, hp: 1, comboWindow: 460, comboPower: 1.85, blind: false, extra: false, part: 1 },
    { id: "dark", name: "暗闇", desc: "ライト部位が弱いと急所が見えない", mark: 1.6, hp: 1.05, comboWindow: 900, comboPower: 1, blind: true, extra: false, part: 1 },
    { id: "multi", name: "多層", desc: "部位が増え、壊した報酬が増える", mark: 1.45, hp: 1.2, comboWindow: 900, comboPower: 1, blind: false, extra: true, part: 1.55 },
  ];

  const TREE = [
    { id: "grip", name: "握力", desc: "打撃 +12%", max: 10, base: 1, growth: 1.62, key: "click", val: 1.12 },
    { id: "inertia", name: "惰性", desc: "選択中の武装 +12%", max: 10, base: 1, growth: 1.62, key: "cps", val: 1.12 },
    { id: "lever", name: "てこの原理", desc: "長押し +18%", max: 8, base: 2, growth: 1.7, key: "pry", val: 1.18 },
    { id: "beat", name: "拍", desc: "コンボ上限 +2", max: 8, base: 2, growth: 1.75, key: "combo", val: 2 },
    { id: "night", name: "夜勤", desc: "留守の計算 +30分", max: 8, base: 3, growth: 1.72, key: "offline", val: 1800 },
    { id: "eye", name: "眼光", desc: "照射の効き +18%", max: 6, base: 2, growth: 1.8, key: "flash", val: 1.18 },
    { id: "shutter", name: "連写", desc: "画面手打撃 +22%", max: 6, base: 2, growth: 1.8, key: "uiClick", val: 1.22 },
    { id: "memory", name: "破損記憶", desc: "部位報酬 +18%", max: 8, base: 2, growth: 1.74, key: "part", val: 1.18 },
    { id: "starter", name: "手癖", desc: "初期化後、先頭から武装が解除される", max: 5, base: 4, growth: 2, key: "start", val: 1 },
    { id: "study", name: "金属疲労の研究", desc: "耐久 -4%", max: 5, base: 5, growth: 2, key: "hp", val: 0.04 },
  ];

  const ACHIEVEMENTS = [
    { id: "hit1", name: "最初の手応え", desc: "錠を叩く", metric: "clicks", goal: 1 },
    { id: "hit100", name: "百の打痕", desc: "打撃 100", metric: "clicks", goal: 100 },
    { id: "hit1k", name: "千の打痕", desc: "打撃 1,000", metric: "clicks", goal: 1000 },
    { id: "hit10k", name: "万の打痕", desc: "打撃 10,000", metric: "clicks", goal: 10000 },
    { id: "layer1", name: "錠が外れた", desc: "層を1つ突破", metric: "layers", goal: 1 },
    { id: "layer6", name: "半ば", desc: "累計6層", metric: "layers", goal: 6 },
    { id: "layer12", name: "一世代", desc: "累計12層", metric: "layers", goal: 12 },
    { id: "layer36", name: "三周", desc: "累計36層", metric: "layers", goal: 36 },
    { id: "gen1", name: "次の世代", desc: "第2世代に入る", metric: "gen", goal: 1 },
    { id: "gen3", name: "第四世代", desc: "第4世代に入る", metric: "gen", goal: 3 },
    { id: "tool1", name: "最初の武装", desc: "武装を1つ持つ", metric: "toolKinds", goal: 1 },
    { id: "toolAll", name: "十二種", desc: "武装を一通り揃える", metric: "toolKinds", goal: 12 },
    { id: "tool50", name: "五種", desc: "武装を5種解除", metric: "toolKinds", goal: 5 },
    { id: "tool200", name: "八種", desc: "武装を8種解除", metric: "toolKinds", goal: 8 },
    { id: "ui1", name: "画面に傷", desc: "画面上部品を1つ壊す", metric: "uiBreaks", goal: 1 },
    { id: "uiAll", name: "全面崩壊", desc: "1層で画面上部品を全部壊す", metric: "uiWipes", goal: 1 },
    { id: "combo20", name: "二十の拍", desc: "コンボ 20", metric: "combo", goal: 20 },
    { id: "combo60", name: "途切れない", desc: "コンボ 60", metric: "combo", goal: 60 },
    { id: "perfect10", name: "決めこじり", desc: "溜め切り 10", metric: "perfects", goal: 10 },
    { id: "perfect50", name: "こじりの型", desc: "溜め切り 50", metric: "perfects", goal: 50 },
    { id: "flash1", name: "ライト破片", desc: "ライト部位を壊す", metric: "uiFlash", goal: 1 },
    { id: "cam1", name: "レンズ粉砕", desc: "カメラ部位を壊す", metric: "uiCam", goal: 1 },
    { id: "parts100", name: "百の破片", desc: "部位を100個外す", metric: "parts", goal: 100 },
    { id: "parts1k", name: "千の破片", desc: "部位を1,000個外す", metric: "parts", goal: 1000 },
    { id: "rich", name: "まとまった破力", desc: "累計破力 100万", metric: "force", goal: 1e6 },
    { id: "rich2", name: "桁が変わる", desc: "累計破力 1兆", metric: "force", goal: 1e12 },
    { id: "prestige1", name: "工場出荷", desc: "初期化する", metric: "prestiges", goal: 1 },
    { id: "prestige5", name: "五度目", desc: "初期化 5回", metric: "prestiges", goal: 5 },
    { id: "offline", name: "留守番", desc: "留守中に破力を得る", metric: "offlines", goal: 1 },
    { id: "codex", name: "図鑑が埋まる", desc: "12種の錠を外す", metric: "codex", goal: 12 },
    { id: "bulk", name: "持ち替え", desc: "別の武装を選ぶ", metric: "switches", goal: 1 },
    { id: "pry100", name: "こじり百", desc: "長押し 100回", metric: "prys", goal: 100 },
    { id: "muta", name: "掟の下で", desc: "通常以外で層を外す", metric: "mutaClears", goal: 1 },
    { id: "clock", name: "時刻を疑った", desc: "時計を20回押した", hint: "時刻が気になる", metric: "clock", goal: 20, secret: true },
    { id: "brownout", name: "電池切れ", desc: "電池を空にした", hint: "光を使いすぎた", metric: "brownouts", goal: 1, secret: true },
  ];

  const FLAVOR = [
    "隙間が見える",
    "手応えが変わった",
    "きしみが小さい",
    "芯に当たっている",
    "ねじが甘い",
    "まだ奥がある",
    "光が通った",
    "金属が甘い",
    "もう一押しだ",
    "音が低くなった",
    "熱を持ってきた",
    "揺れが残っている",
    "油の匂いがする",
    "奥で何かが鳴った",
    "同じ場所が凹んでいる",
  ];

  return { TOOLS, UPGRADES, LAYERS, BASE_HP, PALETTES, MUTATORS, TREE, ACHIEVEMENTS, FLAVOR, SCREEN_UI };
})();
