/* ==========================================================================
   一展照明 YI ZHAN LIGHTING — 核心資料與預設設定
   ========================================================================== */

window.YIZHAN_DATA = {
  // 預設帳號（示範與實測用，密碼亦儲存於本機以支援註冊新客戶）
  defaultUsers: [
    {
      id: "u-admin",
      username: "admin",
      password: "admin123",
      role: "admin",
      name: "許承翰",
      org: "一展照明 營運管理中心",
      email: "admin@yizhan-lighting.tw",
      phone: "02-2708-4190"
    },
    {
      id: "u-client-1",
      username: "client",
      password: "client123",
      role: "client",
      name: "林致遠",
      org: "澄光室內設計事務所",
      email: "lin@chengguang-studio.tw",
      phone: "0912-384-920",
      defaultAddress: "台北市大安區仁愛路四段 112 巷 18 號 2 樓"
    },
    {
      id: "u-client-2",
      username: "client2",
      password: "client123",
      role: "client",
      name: "陳雅筑",
      org: "松菸素石展演空間",
      email: "chen@sushigallery.tw",
      phone: "0928-615-402",
      defaultAddress: "台北市信義區光復南路 133 號東向製菸工廠 1 樓"
    }
  ],

  // 燈具產品目錄（真實建築照明規格與配光參數）
  products: [
    {
      id: "yz-p01",
      code: "YZ-P01",
      category: "pendant",
      categoryLabel: "建築吊燈",
      name: "靜影・圓柱深防眩吊燈",
      subtitle: "Spun Bronze Architectural Pendant",
      image: "assets/product-pendant.jpg",
      cct: "2700K / 3000K",
      cri: "Ra ≥ 97 (R9 94)",
      beam: 24,
      beamLabel: "24° 精準聚光",
      power: "12W · 980 lm",
      ugr: "UGR < 13",
      ip: "IP20",
      dimming: "DALI-2 / 0-10V / 相位調光",
      finish: "陽極霧面古銅 / 消光曜石黑",
      material: "CNC 航太鋁合金車削成型、硼矽酸鹽光學透鏡",
      description: "專為茶席、餐桌與接待島台設計。深退 42mm 蜂巢防眩結構讓視線在水平角度完全見光不見燈，僅在桌面留下溫潤純淨的光池。",
      // 極座標配光曲線相對強度（0°至90°，每10°一筆，正規化 0~1）
      polarCurve: [1.0, 0.88, 0.56, 0.24, 0.08, 0.03, 0.01, 0, 0, 0],
      cdPer1000lm: 3450
    },
    {
      id: "yz-w04",
      code: "YZ-W04",
      category: "wallwash",
      categoryLabel: "線性洗牆",
      name: "漫壁・無邊框偏光洗牆系統",
      subtitle: "Trimless Asymmetric Linear Wallwasher",
      image: "assets/product-wallwash.jpg",
      cct: "2700K–4000K 可調",
      cri: "Ra ≥ 95 (R9 90)",
      beam: 55,
      beamLabel: "非對稱偏光洗牆",
      power: "18W/m · 1,620 lm/m",
      ugr: "UGR < 16",
      ip: "IP44",
      dimming: "DALI-2 DT8 雙色溫調光",
      finish: "預埋無邊框鋁槽 / 霧白烤漆",
      material: "擠型陽極散熱鋁槽、日本進口非對稱微稜鏡光學片",
      description: "預埋於天花石膏板內的零邊框線性洗牆系統。獨特偏光折射使光幕自牆頂 15cm 處均勻鋪展至地坪，精準勾勒礦物塗料與清水模肌理。",
      polarCurve: [0.62, 0.84, 1.0, 0.92, 0.68, 0.36, 0.14, 0.04, 0, 0],
      cdPer1000lm: 1280
    },
    {
      id: "yz-t09",
      code: "YZ-T09",
      category: "track",
      categoryLabel: "磁吸軌道",
      name: "矩光・48V 低壓磁吸展陳投射系統",
      subtitle: "48V Architectural Magnetic Track Spotlight",
      image: "assets/product-track.jpg",
      cct: "3000K / 4000K",
      cri: "Ra ≥ 98 (博物館級)",
      beam: 15,
      beamLabel: "15°–36° 變焦透鏡",
      power: "15W · 1,180 lm",
      ugr: "UGR < 14",
      ip: "IP20",
      dimming: "DALI-2 / Casambi 藍牙單燈控光",
      finish: "細砂消光黑 / 陽極香檳銀",
      material: "壓鑄鋁散熱鰭片、可拆換拉伸透鏡與切光遮片",
      description: "專為藝廊、選物店與當代住宅開發的 48V 安全低壓磁吸軌道。燈頭支援 355° 水平與 90° 俯仰無段鎖定，呈現作品最真實的顏料層次。",
      polarCurve: [1.0, 0.72, 0.31, 0.10, 0.03, 0.01, 0, 0, 0, 0],
      cdPer1000lm: 5200
    },
    {
      id: "yz-c12",
      code: "YZ-C12",
      category: "downlight",
      categoryLabel: "建築嵌燈",
      name: "藏光・微孔徑深黑杯建築嵌燈",
      subtitle: "Micro-Aperture Darklight Recessed Downlight",
      image: "assets/hero-atelier.jpg",
      cct: "2700K / 3000K / 3500K",
      cri: "Ra ≥ 97 (R9 95)",
      beam: 36,
      beamLabel: "36° 柔和中角",
      power: "10W · 860 lm",
      ugr: "UGR < 12",
      ip: "IP54 浴室可用",
      dimming: "DALI-2 0.1% 深度調光",
      finish: "真空電鍍黑光杯 / 暖香檳金光杯",
      material: "鍛造純鋁冷鍛散熱體、模組化快拆彈簧機構",
      description: "僅 Ø55mm 的精巧開孔結合真空鍍膜防眩反射杯，開啟時天花板依然維持靜謐黑洞般的視覺秩序，大幅降低長時間待在室內的視覺疲勞。",
      polarCurve: [1.0, 0.94, 0.78, 0.48, 0.19, 0.05, 0.01, 0, 0, 0],
      cdPer1000lm: 2150
    }
  ],

  // 建築案場實績
  projects: [
    {
      id: "prj-01",
      year: "2026",
      location: "台北・大安區",
      category: "商業與茶空間",
      title: "素石茶室 SUSHI TEA ATELIER",
      cctScheme: "2700K 暖光主軸 · CRI 97",
      fixturesUsed: "YZ-P01 靜影吊燈、YZ-W04 偏光洗牆",
      summary: "以低位 2700K 聚光界定茶席焦點，牆面保留大面積 18 Lux 的柔暗留白，讓器物與茶湯色澤自然浮現。"
    },
    {
      id: "prj-02",
      year: "2025",
      location: "台中・西區",
      category: "建築事務所",
      title: "森嶼建築設計總部",
      cctScheme: "3000K / 4000K 日夜場景切換",
      fixturesUsed: "YZ-T09 磁吸軌道、YZ-C12 深黑杯嵌燈",
      summary: "導入 DALI-2 晝夜節律控制，白日繪圖區維持 4000K 500 Lux 高演色照明，傍晚自動緩降為 3000K 討論氛圍。"
    },
    {
      id: "prj-03",
      year: "2025",
      location: "新竹・竹北",
      category: "私人美術館",
      title: "山丘當代器物館",
      cctScheme: "3000K Ra 98 博物館光譜",
      fixturesUsed: "YZ-T09 變焦投射燈、YZ-W04 無邊框洗牆",
      summary: "全館零紫外線光譜配光，針對木作、陶器與油畫分別設定 15° 與 24° 光束角，兼顧文物保存與觀展張力。"
    },
    {
      id: "prj-04",
      year: "2024",
      location: "台南・中西區",
      category: "老宅旅宿",
      title: "巷隅光影老屋行旅",
      cctScheme: "2400K–2700K 燭光級調光",
      fixturesUsed: "YZ-C12 IP54 防潮嵌燈、訂製黃銅壁燈",
      summary: "在不破壞磨石子與檜木屋架的前提下，將線性洗牆隱入舊梁陰影處，重現老屋夜間溫潤靜謐的空間呼吸感。"
    }
  ],

  // 預設維修工單（示範既有維護紀錄）
  defaultTickets: [
    {
      id: "YZ-M20261128-01",
      clientId: "u-client-1",
      clientOrg: "澄光室內設計事務所",
      clientName: "林致遠",
      contactPhone: "0912-384-920",
      siteName: "大安區素石茶室案場",
      siteAddress: "台北市大安區仁愛路四段 112 巷 18 號 1 樓",
      fixtureModel: "YZ-P01 靜影・圓柱深防眩吊燈",
      quantity: 2,
      zone: "主茶席中島上方",
      issueType: "DALI／調光異常",
      urgency: "priority",
      preferredDate: "2026-12-06",
      preferredSlot: "上午 09:30–12:00",
      description: "調光降至 20% 以下時，右側第 2 盞吊燈出現輕微明暗抖動，其餘同迴路燈具正常。推測為單顆 DALI 驅動電源異常。",
      photoDataUrl: "",
      status: "dispatched", // received | dispatched | repairing | resolved
      assignedTech: "陳光哲 資深光電技師",
      adminNote: "已調閱該案場 2026/02 竣工配置圖，將攜帶同批號 12W DALI-2 驅動器 2 組到場交叉測試與更換。",
      createdAt: "2026-11-28 14:22",
      updatedAt: "2026-11-29 10:05"
    },
    {
      id: "YZ-M20261114-03",
      clientId: "u-client-1",
      clientOrg: "澄光室內設計事務所",
      clientName: "林致遠",
      contactPhone: "0912-384-920",
      siteName: "澄光事務所會議室",
      siteAddress: "台北市大安區仁愛路四段 112 巷 18 號 2 樓",
      fixtureModel: "YZ-W04 漫壁・無邊框偏光洗牆系統",
      quantity: 1,
      zone: "北側入口形象牆",
      issueType: "色溫／亮度偏移",
      urgency: "normal",
      preferredDate: "2026-11-18",
      preferredSlot: "下午 13:30–17:00",
      description: "入口洗牆燈最左側 1.2 米區段色溫較相鄰區段略偏冷白，請協助校正 DT8 通道設定。",
      photoDataUrl: "",
      status: "resolved",
      assignedTech: "林柏宇 系統調光工程師",
      adminNote: "已於 11/18 完成現場 DALI DT8 群組重新定址並校準 3000K 一致性，客戶確認驗收完畢。",
      createdAt: "2026-11-14 09:40",
      updatedAt: "2026-11-18 16:30"
    },
    {
      id: "YZ-M20261202-02",
      clientId: "u-client-2",
      clientOrg: "松菸素石展演空間",
      clientName: "陳雅筑",
      contactPhone: "0928-615-402",
      siteName: "東向展演廳 B 區",
      siteAddress: "台北市信義區光復南路 133 號東向製菸工廠 1 樓",
      fixtureModel: "YZ-T09 矩光・48V 低壓磁吸展陳投射系統",
      quantity: 3,
      zone: "主展牆第 4 軌道",
      issueType: "完全不亮",
      urgency: "urgent",
      preferredDate: "2026-12-05",
      preferredSlot: "夜間施工 19:00–21:30",
      description: "佈展調整軌道燈頭位置後，該支 48V 軌道整排 3 顆燈頭同時熄滅，配電盤無跳脫，下週一開展前需緊急檢修。",
      photoDataUrl: "",
      status: "received",
      assignedTech: "待指派",
      adminNote: "已收件並列為開展前緊急件，客服將於今日 14:00 前致電確認夜間進場動線。",
      createdAt: "2026-12-02 18:15",
      updatedAt: "2026-12-02 18:40"
    }
  ],

  // 技師名單
  technicians: [
    "待指派",
    "陳光哲 資深光電技師",
    "林柏宇 系統調光工程師",
    "黃建宏 現場維護主任",
    "吳佳穎 光學檢測專員"
  ]
};
