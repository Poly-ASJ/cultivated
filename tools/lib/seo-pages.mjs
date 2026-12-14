// 对外可见的页面清单：分享标签与 sitemap 共用这一份，避免两处各写一套。
// 跳转桩（evidence、artifacts/our-*、story-our-climate）、站长页、预览页都不在这里：
// 它们标了 noindex，不该进 sitemap，也不需要分享卡片。

export const BASE = "https://poly-asj.github.io/cultivated";

export const PAGES = [
  {
    file: "index.html",
    path: "/",
    title: "Carbon cuts, made checkable",
    desc: "ASJ Pazhou's Our World entry: a carbon-cutting project with progress, evidence and finished work."
  },
  {
    file: "paper-trail/index.html",
    path: "/paper-trail/",
    title: "Paper Trail · CultivatED",
    desc: "The paper trail behind every number: travel ledger, transport receipts and the materials list."
  },
  {
    file: "paper-trail/raw-records.html",
    path: "/paper-trail/raw-records",
    title: "Raw records · CultivatED",
    desc: "Raw records anyone can check: bills, ride orders and step counts, kept as original images."
  },
  {
    file: "artifacts/index.html",
    path: "/artifacts/",
    title: "Artifacts · CultivatED",
    desc: "Finished work from the four tasks: poster, video, presentation and written proposal."
  },
  {
    file: "stages/our-climate.html",
    path: "/stages/our-climate",
    title: "Our Climate · CultivatED",
    desc: "Badge stage one: what was measured, what was built and where the numbers came from."
  },
  {
    file: "stages/our-food.html",
    path: "/stages/our-food",
    title: "Our Food · CultivatED",
    desc: "Badge stage two: the market survey, the paper records and what the counts show."
  },
  {
    file: "stages/our-world.html",
    path: "/stages/our-world",
    title: "Our World · CultivatED",
    desc: "Badge stage three: four task slots held open before the work starts."
  },
  {
    file: "stages/our-climate/full-story.html",
    path: "/stages/our-climate/full-story",
    title: "Our Climate · Full story · CultivatED",
    desc: "The long version: what was done, where the numbers came from and what comes next."
  },
  {
    file: "stages/our-food/full-story.html",
    path: "/stages/our-food/full-story",
    title: "Our Food · Full story · CultivatED",
    desc: "The long version of Our Food: the survey, the records and the open questions."
  },
  {
    file: "stages/our-world/full-story.html",
    path: "/stages/our-world/full-story",
    title: "Our World · Full story · CultivatED",
    desc: "The long version of Our World: what is planned and what is still open."
  },
  {
    file: "team.html",
    path: "/team",
    title: "About us · CultivatED",
    desc: "Eight students, four tasks and four stages, with the part each person built."
  },
  {
    file: "support.html",
    path: "/support",
    title: "Support · CultivatED",
    desc: "The school and the organisations behind the badge handbook that sets this project tasks."
  },
  {
    file: "feedback.html",
    path: "/feedback",
    title: "Send feedback · CultivatED",
    desc: "Send a correction, a source or a question about any claim on this site."
  },
  {
    file: "changelog.html",
    path: "/changelog",
    title: "Changelog · CultivatED",
    desc: "Every release from 0.3.0 to 0.9.8, written in plain language."
  }
];
