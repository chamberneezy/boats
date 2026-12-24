// Simplified Chinese: the guide pages' words and the lake names (2026-12-24). The rest of the
// site's Chinese is in zh.site.ts and zh.pages.ts. Drafts for the owner's review.
import type { Strings } from '../i18n.ts';

export const lakeNames: Record<string, string> = {
  'lake-lucerne': '卢塞恩湖',
  'lake-geneva': '日内瓦湖',
  'lake-zurich': '苏黎世湖',
  'lake-zug': '楚格湖',
  'lake-thun': '图恩湖',
  'lake-brienz': '布里恩茨湖',
  'lake-neuchatel': '纳沙泰尔湖',
  'lake-biel': '比尔湖',
  'lake-murten': '穆尔滕湖',
  'lake-constance': '博登湖',
  'lake-lugano': '卢加诺湖',
  'lake-maggiore': '马焦雷湖',
};

export const strings: Strings = {
  allLakes: '湖泊指南',
  planYourTrip: '规划行程',
  planYourTripText: '您所选日期湖上的每个码头和每班船。',
  searchTrips: '搜索班次',
  findYourTripOn: (lake) => `查找${lake}的班次`,
  searchCardText: '任意两个码头、时刻表内任意日期，并显示执行班次的船只。',
  photo: '图片',
  alsoIn: '其他语言',
  colon: '：',
  faqHeading: '常见问题',
  tableFrom: '出发',
  tableTo: '到达',
  perDayPrefix: '每日班次，',
  about: '约',
  trip: '航线', // a pier pair (Luzern → Weggis), as the guides' "热门航线" heading; 班次 stays for runs on the timetable
  time: '用时',
  boatsADay: '每日班次，',
  fastest: '最快',
  lakesTitle: '乘船游瑞士湖泊：湖泊指南 — Lacus',
  lakesDescription: '乘船游览瑞士十二个湖泊：每个湖的船只、码头、时刻表、通票和特色游船指南，以及所有班次的搜索。',
  lakesHeading: '乘船游瑞士湖泊',
  lakesIntro: '船开往哪里、需要多长时间、何时运营、哪些通票有效，逐湖介绍。然后在一次搜索中找到您的班次。',
  statLakes: '湖泊',
  statPiers: '码头',
  statSearch: '次搜索，涵盖全部',
  readGuide: '阅读指南 →',
  readGuideIn: (lake) => `${lake}：阅读指南`,
  guideInFallback: '英文指南 →',
  guideSoon: '指南即将推出',
  piersOn: (lake) => `${lake}的码头`,
  piersOnText: '每个码头的页面显示船开往哪里以及当天的所有船班。',
};
