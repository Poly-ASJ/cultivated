/* CultivatED — site data
 *
 * 所有内容都在这里改，改完刷新页面就行，不用碰 HTML。
 * 文字用双语对象："k1037"
 * status 只能是：done（已完成）/ wip（进行中）/ todo（还没开始）
 *
 * 作品库加一件作品：往 works 数组里加一项即可，cover 可以留空（显示缩写），
 * 也可以填图片路径，比如 "assets/img/poster.webp"。
 */

window.CE_DATA = {
  /* 首页顶部四个数字 */
  /* tone 只给「成绩」类数字：g 系是改善，r1 是变差；日期之类的标记不给色 */
  stats: [
    { value: "57", tone: "g2", label: "k1038", href: "paper-trail#g2" },
    { value: "6,504", tone: "g1", label: "k0841", href: "paper-trail#steps" },
    { value: "-69%", tone: "g3", label: "k0566", href: "paper-trail#g1" },
    { value: "12.18", static: true, label: "k1041", href: "stages/our-climate/full-story#deliver" }
  ],

  /* 团队 */
  team: [
    { name: "Kellie", role: "k1042", tag: "MAIN" },
    { name: "Shawn", role: "k1043", tag: "MAIN" },
    { name: "Leo", role: "k1044", tag: "M9" },
    { name: "Andrew", role: "k1044", tag: "M9" },
    { name: "Nathalie", role: "k1046", tag: "M10" },
    { name: "Sunny", role: "k1046", tag: "M10" },
    { name: "Dora", role: "k1048", tag: "M14" },
    { name: "Ann", role: "k1048", tag: "M14" }
  ],

  /* 时间线 */
  phases: [
    {
      when: "2026.11", whenSub: "k1050",
      title: "k1051",
      body: "k1052"
    },
    {
      when: "2026.12", whenSub: "k1053",
      title: "k1054",
      body: "k1055"
    },
    {
      when: "2027.01–04", whenSub: "k1056",
      title: "k1057",
      body: "k1058"
    },
    {
      when: "2027.05–06", whenSub: "k1059",
      title: "k1060",
      body: "k1061"
    }
  ],

  /* 徽章三阶段：日期只用来决定打开成果库时默认落到哪一阶段 */
  badgePhases: [
    { id: "climate", from: "2026-01-01", name: "k0016" },
    { id: "food", from: "2026-12-01", name: "k0021" },
    { id: "world", from: "", name: "k0026" }
  ],

  /* 作品存放地 —— 加新作品就往下复制一行 */

  /* 交通记录：只保留交通相关条目，每份 = 一张裁切拼接图 */
  evidenceFiles: [
    {
      id: "E01",
      title: "k1065",
      span: "k1066",
      note: "k1067",
      dir: "files/evidence/transport/e01", count: 1
    },
    {
      id: "E02",
      title: "k1068",
      span: "k1069",
      note: "k1067",
      dir: "files/evidence/transport/e02", count: 1
    },
    {
      id: "E03",
      title: "k1071",
      span: "k1072",
      note: "k1067",
      dir: "files/evidence/transport/e03", count: 1
    },
    {
      id: "E04",
      title: "k1074",
      span: "k1075",
      note: "k1067",
      dir: "files/evidence/transport/e04", count: 1
    }
  ],

  works: [
    {
      order: -1,
      title: "k1077",
      slug: "recycled-paper",
      phase: "climate",
      desc: "k1078",
      status: "done", badge: "PPTX", date: "2026.11.29", by: "Leo + Andrew", corner: "k1290",
      href: "files/OurWorld-M9-Recycled-Paper-EN-2026.11.29.pptx?v=68",
      preview: {
        kind: "pdf",
        src: "files/OurWorld-M9-Recycled-Paper-EN-2026.11.29.pdf?v=68",
        fallback: { dir: "files/preview/leo-andrew-paper-en", count: 8 }
      },
      downloads: [
        { label: "k1079", href: "files/OurWorld-M9-Recycled-Paper-EN-2026.11.29.pptx?v=68" },
        { label: "k1080", href: "files/OurWorld-M9-Recycled-Paper-EN-2026.11.29.pdf?v=68" }
      ],
      cover: "assets/img/paper-leo-andrew-en.webp",
      locales: [
        {
          code: "en", label: "k1081", slides: 8,
          preview: {
            kind: "pdf",
            src: "files/OurWorld-M9-Recycled-Paper-EN-2026.11.29.pdf?v=68",
            fallback: { dir: "files/preview/leo-andrew-paper-en", count: 8 }
          },
          downloads: [
            { label: "k1079", href: "files/OurWorld-M9-Recycled-Paper-EN-2026.11.29.pptx?v=68" },
            { label: "k1080", href: "files/OurWorld-M9-Recycled-Paper-EN-2026.11.29.pdf?v=68" }
          ],
          cover: "assets/img/paper-leo-andrew-en.webp"
        },
        {
          code: "zh", label: "k1084", slides: 8,
          preview: {
            kind: "pdf",
            src: "files/OurWorld-M9-Recycled-Paper-CN-2026.11.29.pdf?v=68",
            fallback: { dir: "files/preview/leo-andrew-paper-zh", count: 8 }
          },
          downloads: [
            { label: "k1079", href: "files/OurWorld-M9-Recycled-Paper-CN-2026.11.29.pptx?v=68" },
            { label: "k1080", href: "files/OurWorld-M9-Recycled-Paper-CN-2026.11.29.pdf?v=68" }
          ],
          cover: "assets/img/paper-leo-andrew-zh.webp"
        }
      ]
    },
    {
      order: 0,
      title: "k1087",
      slug: "mission-deck",
      phase: "climate",
      desc: "k1088",
      status: "done", badge: "PPTX", date: "2026.11.29", by: "Shawn", corner: "k1291",
      href: "files/OurWorld-MainMission-Trailer-2026.11.29.pptx?v=68",
      preview: {
        kind: "pdf",
        src: "files/OurWorld-MainMission-Trailer-2026.11.29.pdf?v=68",
        fallback: { dir: "files/preview/trailer-en", count: 6 }
      },
      downloads: [
        { label: "k1079", href: "files/OurWorld-MainMission-Trailer-2026.11.29.pptx?v=68" },
        { label: "k1080", href: "files/OurWorld-MainMission-Trailer-2026.11.29.pdf?v=68" }
      ],
      cover: "assets/img/deck-en.webp",
      locales: [
        {
          code: "en", label: "k1081", slides: 6,
          preview: {
            kind: "pdf",
            src: "files/OurWorld-MainMission-Trailer-2026.11.29.pdf?v=68",
            fallback: { dir: "files/preview/trailer-en", count: 6 }
          },
          downloads: [
            { label: "k1079", href: "files/OurWorld-MainMission-Trailer-2026.11.29.pptx?v=68" },
            { label: "k1080", href: "files/OurWorld-MainMission-Trailer-2026.11.29.pdf?v=68" }
          ],
          cover: "assets/img/deck-en.webp"
        },
        {
          code: "zh", label: "k1084", slides: 7,
          preview: {
            kind: "pdf",
            src: "files/OurWorld-MainMission-Trailer-CN-2026.11.29.pdf?v=68",
            fallback: { dir: "files/preview/trailer-cn", count: 7 }
          },
          downloads: [
            { label: "k1079", href: "files/OurWorld-MainMission-Trailer-CN-2026.11.29.pptx?v=68" },
            { label: "k1080", href: "files/OurWorld-MainMission-Trailer-CN-2026.11.29.pdf?v=68" }
          ],
          cover: "assets/img/deck-cn.webp"
        }
      ]
    },
    {
      title: "k0904",
      slug: "vertical-film",
      phase: "climate",
      desc: "k1098",
      status: "wip", badge: "VIDEO", date: "k1099", by: "Shawn",
      href: "", cover: "assets/img/video.webp"
    },
    {
      title: "k1100",
      slug: "transport-ledger",
      phase: "climate",
      desc: "k1101",
      status: "done", badge: "DATA", date: "11.02–11.20", by: "Shawn",
      href: "evidence", cover: "assets/img/ledger-11.webp"
    },
    {
      title: "k1102",
      slug: "self-shot-clips",
      phase: "climate",
      desc: "k1103",
      status: "done", badge: "CLIPS", date: "11.09–11.11", by: "Shawn",
      href: "assets/img/clip-a.webp",
      cover: "assets/img/clip-a.webp"
    },
    {
      title: "k1104",
      slug: "four-writeups",
      phase: "climate",
      desc: "k1105",
      status: "todo", badge: "DOC", date: "k1106", by: "Shawn",
      href: "", cover: ""
    },
    {
      title: "k0909",
      slug: "ourworld-proposal",
      phase: "climate",
      desc: "k1108",
      status: "todo", badge: "PDF", date: "12.18", by: "Shawn",
      href: "", cover: ""
    }
  ],

  /* 证据库 · 出行账本 */
  bikeRecords: {
    count: 60,
    dir: "files/evidence/bike/full",
    thumb: "files/evidence/bike/thumb",
    note: "k1109"
  },

  stepsInfo: {
    target: "k1110",
    months: [
      { label: "k1111", avg: "5,095", total: "157,970",
        met: "k1112",
        img: "files/evidence/steps/oct-daily.jpg?v=68", cal: "files/evidence/steps/oct-calendar.jpg?v=68" },
      { label: "k1113", avg: "6,504", total: "182,115",
        met: "k1114",
        img: "files/evidence/steps/nov-daily.jpg?v=68", cal: "files/evidence/steps/nov-calendar.jpg?v=68" }
    ],
    note: "k1115"
  },

  transport: {
    total: "¥151",
    totalNote: "k1116",
    rows: [
      { name: "k1117",
        count: "18 → 21 → 6", date: "k1292", amount: "¥492 → ¥151", delta: "-¥341", dir: "down" },
      { name: "k1118",
        count: "10 → 11 → 33", date: "k1292", amount: "¥35 → ¥127", delta: "+¥92", dir: "up" },
      { name: "k1119",
        count: "15 → 6 → 24", date: "k1292", amount: "¥41 → ¥73", delta: "+¥32", dir: "up" }
    ],
    aside: [
      { name: "k1120",
        count: "3 → 1 → 0", date: "k1292", amount: "¥830 → ¥0", delta: "-¥830", dir: "down" }
    ],
    monthTotal: "¥1,397 → ¥909 → ¥352",
    sum: { label: "k1121", amount: "¥1,397 → ¥909 → ¥352", delta: "-¥1,045", dir: "down" },
    compare: [
      { label: "k1122", value: "18 → 6", tone: "g2" },
      { label: "k1123", value: "10 → 33", tone: "g3" },
      { label: "k1124", value: "15 → 24", tone: "g2" },
      { label: "k1125", value: "¥1,397 → ¥352", tone: "g3" }
    ]
  },



  /* 证据库 · 清单 */
  evidence: [
    { item: "k1126", status: "done", note: "k1127" },
    { item: "k1128", status: "done", note: "17:43 · 11.09–11.11" },
    { item: "k0537", status: "done", note: "k1130" },
    { item: "k1131", status: "todo", note: "k1132" },
    { item: "k1133", status: "todo", note: "k1134" },
    { item: "k1135", status: "todo", note: "k1136" },
    { item: "k1137", status: "todo", note: "k1138" },
    { item: "k1139", status: "todo", note: "k1140" }
  ],


  /* 四项任务 —— 团队页用 */
  missions: [
    {
      code: "M9", title: "k0084",
      who: "Leo · Andrew", status: "done",
      what: "k1142",
      gap: "k1143"
    },
    {
      code: "M10", title: "k0091",
      who: "Nathalie · Sunny", status: "done",
      what: "k1145",
      gap: "k1146"
    },
    {
      code: "M14", title: "k0097",
      who: "Dora · Ann", status: "wip",
      what: "k1148",
      gap: "k1149"
    },
    {
      code: "L3", title: "k1150",
      who: "Kellie · Shawn", status: "wip",
      what: "k1151",
      gap: "k1152"
    }
  ],
};
