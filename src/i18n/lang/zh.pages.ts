// Help, About, the legal notice and the privacy notice in Simplified Chinese (zh, mainland usage;
// owner, 2026-12-24), translated from HELP_EN/ABOUT_EN (pages/infoContent.ts) and LEGAL_EN/PRIVACY_EN
// (pages/legalContent.ts). Same facts as the English; the legal texts change no fact. In a text,
// {key|words} is a link the page fills in. Drafts for the owner's review.
import type { HelpContent, AboutContent } from '../../pages/infoContent.ts';
import type { LegalContent } from '../../pages/legalContent.ts';

// ---- Help -------------------------------------------------------------------------------------

export const help = (lakeList: string): HelpContent => ({
  eyebrow: '帮助',
  title: 'Lacus 使用说明',
  intro: '如何查找瑞士湖泊上的船班，时间和标志的含义，以及在哪里购票。',
  pageTitle: '帮助：Lacus 使用说明 — Lacus',
  description:
    '如何用 Lacus 查找瑞士湖泊上的船班：船间换乘、瑞士时间、码头编号、时刻表、船票和通票、通知、水上出租车和特色游船。',
  sections: [
    {
      title: '查找班次',
      questions: [
        {
          q: '如何查找船班？',
          a: '打开“搜索班次”，选择湖泊，再选择出发码头和想要到达的码头。Lacus 会显示从您设定的日期和时间起接下来的班次，附出发和到达时间。打开某个班次即可查看完整信息。',
        },
        {
          q: 'Lacus 涵盖哪些湖泊？',
          a: `十二个：${lakeList}。共约240个码头，以及停靠这些码头的每一班公共船，包括明轮蒸汽船。`,
        },
        {
          q: '为什么列表中缺少某些码头？',
          a: 'Lacus 只列出在您所选日期和时间、从您的出发码头有船可达的码头。如果某个码头没有出现，说明那时没有船从您的码头前往那里：请换一天或换个时间试试。许多码头仅在夏季有船停靠。',
        },
        {
          q: '一个班次可以包含换船吗？',
          a: '可以。没有船直达时，Lacus 会查找最多换乘两次的班次，两船之间最多等候两小时，最远可查到七天后。Lacus 只规划乘船行程：火车、巴士和登山铁路不在其中。',
        },
        {
          q: '我在码头上，不知道船开往哪里。怎么办？',
          a: '打开菜单，在其搜索框中输入码头名称。它会打开该湖泊的搜索，以您所在的码头为出发地，并列出从那里有船可达的每个码头。',
        },
        {
          q: '时间采用哪个时区？',
          a: '始终为瑞士时间，与您的手机或电脑所在时区无关。',
        },
        {
          q: '“2号码头”是什么意思？',
          a: '少数大站有多个码头：Luzern、Weggis、Zürich Bürkliplatz 和 Wädenswil。编号告诉您船从哪个码头出发。在已知码头位置的地方，点按编号即可在小地图上查看。',
        },
      ],
    },
    {
      title: '时刻表',
      questions: [
        {
          q: '时刻表来自哪里？',
          a: '来自瑞士公共交通的官方时刻表，由瑞士出行开放数据平台（opentransportdata.swiss）发布。Lacus 每天检查，因此船运公司发布新季节或新码头后，就会在这里显示。',
        },
        {
          q: '船全年运行吗？',
          a: '许多湖泊全年有船，冬季船班少得多；其他湖泊的定期船班在深秋至春季之间停航，有些码头仅在夏季有船停靠。Lacus 显示您所选日期实际运行的船班，每个湖泊的指南也介绍了其运营季节。',
        },
        {
          q: '为什么纸质时刻表上的某个班次没有显示？',
          a: '当船运公司取消班次时，例如因湖水水位过低，Lacus 会在这些班次不运行的日子将其略去。该湖泊的搜索页和指南上会有通知说明变动内容，并附船运公司公告的链接。',
        },
        {
          q: '班次旁的彩色圆点是什么意思？',
          a: '绿色表示准点，橙色表示延误，红色表示取消。大多数船运公司不发布实时延误信息，因此除非有延误或取消的报告，班次都显示为准点。遇到暴风雨或高水位时，请查看船运公司自己的页面。',
        },
        {
          q: '我的班次由哪艘船执行？',
          a: '在卢塞恩湖、苏黎世湖和日内瓦湖，船运公司会公布每天每个班次由哪艘船执行，Lacus 会显示船名、它是机动船还是明轮蒸汽船，以及船上设施。在没有公布这些信息的地方，Lacus 宁可不显示船只，也不会猜测。',
        },
      ],
    },
    {
      title: '船票',
      questions: [
        {
          q: '可以在 Lacus 中购票吗？',
          a: '不可以。Lacus 不出售船票，也不出售任何其他东西。每个班次都有一个“购票”按钮，会打开船运公司自己的网店：在有些湖泊直接打开该班次，在其他湖泊则打开船运公司的购票页面。',
        },
        {
          q: '瑞士通票在船上有效吗？',
          a: '大多数定期湖船可使用 GA通票和 Swiss Travel Pass，持半价卡可享50%折扣。特色游船通常单独售票；详情请见各船运公司的网店，每个湖泊的指南也列出了适用的通票。',
        },
      ],
    },
    {
      title: '游船、水上出租车和应用',
      questions: [
        {
          q: '特色游船在哪里？',
          a: '奶酪火锅、早午餐、满月和烟花游船，附船运公司自己的名称、日期和价格，都在 iPhone 和 Android 版 Lacus 应用中。如果某个湖泊有特色游船，网站会在该湖泊的搜索页和指南上显示接下来的几趟。',
        },
        {
          q: '没有定期船班时，还能坐船吗？',
          a: '在一些湖泊上，您可以预订水上出租车，深夜或淡季也可以。Lacus 在湖泊指南和搜索中列出这些服务，附服务区域，以及船运公司公布的服务时间、价格和电话号码。水上出租车没有时刻表：请致电船运公司或在线预订。',
        },
        {
          q: 'Lacus 免费吗？需要账户吗？',
          a: 'Lacus 免费，包括本网站以及即将推出的 iPhone 和 Android 应用。无需购买任何东西，也无需账户。应用还可让您在湖泊的 3D 地图上选择码头。',
        },
      ],
    },
  ],
  outro: '准备出发了吗？{search|搜索班次}，或阅读{guides|湖泊指南}。',
});

// ---- About ------------------------------------------------------------------------------------

export const about = (lakeList: string): AboutContent => ({
  eyebrow: '关于',
  title: '关于 Lacus',
  intro: '瑞士十二大湖泊船班的一张时刻表：每一班公共船和每一个码头，一次搜索全部可查。',
  pageTitle: '关于 Lacus：瑞士十二个湖泊的船班时刻表 — Lacus',
  description:
    'Lacus 是什么，它的船班时刻表、船名、游船和通知来自哪里，以及它不是什么：不是船运公司，也不是售票网店。',
  whatTitle: 'Lacus 是什么',
  what: [
    `Lacus 汇集了瑞士十二个湖泊的船班时刻表：${lakeList}。共约240个码头，以及停靠这些码头的每一班公共船，从明轮蒸汽船到港口穿梭船和汽车渡轮。选择两个码头和一个日期，Lacus 就会找到两者之间的班次，直达或需船间换乘。`,
    '本网站提供班次搜索、各湖泊主码头的出发班次以及{guides|每个湖泊的指南}，有英语、德语、法语、意大利语、阿拉伯语、日语、中文和印地语版本。即将推出的 iPhone 和 Android 版 Lacus 应用免费且无需账户；应用还提供每个湖泊的 3D 地图，可在上面选择码头，并列出每个湖泊的特色游船。',
  ],
  dataTitle: '数据来源',
  data: [
    {
      label: '时刻表',
      text: '瑞士公共交通的官方时刻表，由瑞士出行开放数据平台（{otd|opentransportdata.swiss}）发布。Lacus 每天检查，因此船运公司发布新季节或新码头后，就会在这里显示。所有时间均为瑞士时间。',
    },
    {
      label: '船名',
      text: '在卢塞恩湖、苏黎世湖和日内瓦湖，船运公司（SGV、ZSG 和 CGN）会公布每天每个班次由哪艘船执行。在其他地方，Lacus 宁可不标注船名，也不会猜测。',
    },
    {
      label: '特色游船',
      text: '船运公司自己的游船和活动页面（SGV、ZSG、BSG、LNM、SGZ 和 Vorarlberg Lines），使用其自己的标题、日期和价格。船运公司未以某种语言发布的标题，由我们翻译。',
    },
    {
      label: '通知和水上出租车',
      text: '仅限船运公司自己宣布或发布的内容，附其页面链接和最近一次核实的日期。',
    },
    {
      label: '湖泊指南',
      text: '根据船运公司的官方页面和时刻表编写；每份指南中的班次和每日船班数量均直接从时刻表统计得出。',
    },
    {
      label: '地图',
      text: '湖泊和湖岸 © {osm|OpenStreetMap 贡献者}；高程数据来自 Mapzen Terrain Tiles。',
    },
  ],
  notTitle: 'Lacus 不是什么',
  not: 'Lacus 不是船运公司，也不出售任何东西。船票向各湖泊运营船只的船运公司购买；每个班次都链接到船运公司自己的网店。当天气或水位导致时刻表临时变动时，应以船运公司自己的页面为准。更多信息请见{help|帮助}。',
  creditsTitle: '图片来源',
  creditsIntro: '图片来自 Wikimedia Commons 贡献者，按所列许可协议使用；已调整尺寸并裁剪。',
  cruisesLabel: '游船',
  by: '作者',
});

// ---- Legal notice ------------------------------------------------------------------------------

export const legal: LegalContent = {
  eyebrow: '法律信息',
  title: '法律声明',
  intro: '谁在运营 lacusapp.ch、如何联系我们，以及网站上的时刻表能承诺什么、不能承诺什么。',
  pageTitle: '法律声明 — Lacus',
  description: '谁在运营 lacusapp.ch 以及如何联系 Lacus，船班时刻表的免责声明、链接和版权。',
  sections: [
    {
      title: '网站运营者',
      paragraphs: ['lacusapp.ch 由 Lacus 运营，这是一个为瑞士湖泊制作船班时刻表的独立项目。', '电子邮件：{mail|info@lacusapp.ch}'],
    },
    {
      title: '不是船运公司',
      paragraphs: [
        'Lacus 不是船舶运营商，不由任何船运公司、SBB 或瑞士公共交通行业运营，也与它们没有关联。Lacus 不出售任何东西：“购票”链接会打开船运公司自己的网店。',
      ],
    },
    {
      title: '时刻表不作保证',
      paragraphs: [
        '时刻表来自瑞士官方时刻表数据和船运公司自己的页面（{about|数据来源}）。我们力求正确显示这些信息，但船班可能因水位过低、天气恶劣或活动等原因临时变动，应以船运公司自己的页面为准。Lacus 不保证时间、班次、价格或其他信息正确、完整或最新，并在法律允许的范围内，对因使用本网站而造成的任何损失或损害不承担责任。',
      ],
    },
    {
      title: '指向其他网站的链接',
      paragraphs: ['指向船运公司和其他网站的链接旨在为您提供帮助。其内容由各自的运营者负责；我们对此没有影响。'],
    },
    {
      title: '版权',
      paragraphs: [
        '本网站的文字、设计和软件归 Lacus 所有。时刻表数据：opentransportdata.swiss，依其使用条款。地图：© OpenStreetMap 贡献者和 Mapzen Terrain Tiles。图片：归其作者所有，依{about|关于 Lacus}页面所列的许可协议使用。',
      ],
    },
  ],
};

// ---- Privacy -----------------------------------------------------------------------------------

export const privacy: LegalContent = {
  eyebrow: '隐私',
  title: '隐私声明',
  intro: '使用 lacusapp.ch 时，您的数据会如何处理。简而言之：无账户、无 Cookie、无分析、无广告。',
  pageTitle: '隐私声明 — Lacus',
  description: 'lacusapp.ch 如何处理您的数据：无账户、无 Cookie、无分析或广告；您的浏览器会连接哪些服务，以及哪些数据保留在您的设备上。',
  updated: '最后更新：2026年12月24日',
  sections: [
    {
      title: '负责方',
      paragraphs: ['Lacus，lacusapp.ch 的运营者（{legal|法律声明}）。有关您数据的任何问题，请联系：{mail|info@lacusapp.ch}。'],
    },
    {
      title: '我们不做的事',
      paragraphs: [
        'lacusapp.ch 没有账户，不设置 Cookie，不使用任何分析或跟踪工具，也不显示广告。我们不会询问您的姓名、电子邮件地址或位置，也不建立用户画像。',
      ],
    },
    {
      title: '托管',
      paragraphs: [
        '本网站托管于 Firebase Hosting，这是 Google（Google Ireland Limited 和美国 Google LLC）的一项服务。为提供页面，Google 的服务器必须处理您的 IP 地址、页面地址、访问时间和您浏览器的信息，并出于运营和安全目的，将其在服务器日志中保存一段有限的时间。网站读取的时刻表来自 Google Cloud Storage，它会处理同样的信息。',
      ],
    },
    {
      title: '网站加载的其他服务',
      paragraphs: [
        '字体：网站的字体从 Google Fonts 加载（阿拉伯语、日语、中文和印地语页面还会加载适用于该文字的 Noto Sans 字体）；您的浏览器会将您的 IP 地址发送给 Google。',
        '3D 湖泊地图：地图从 unpkg.com（一个提供程序代码的公共服务）加载程序库 three.js，该服务会收到您的 IP 地址。',
        '码头地图：在有编号码头的班次上，码头地图会从 OpenStreetMap 基金会的服务器（tile.openstreetmap.org）加载地图图块，这些服务器会收到您的 IP 地址。',
        '时刻表备用方案：当网站自己的时刻表无法给出答案时（这种情况很少见），您的浏览器会向 Opendata.ch 的瑞士公共时刻表服务 transport.opendata.ch 发出请求，发送您搜索的码头、日期和时间以及您的 IP 地址。',
      ],
    },
    {
      title: '保留在您设备上的数据',
      paragraphs: [
        '为了加快速度并在网络较差时也能使用，网站会将时刻表、湖泊和码头列表、通知、水上出租车以及最近的搜索结果保存在您浏览器的存储中。这些数据保留在您的设备上，绝不会发送给我们。您可以随时在浏览器中清除本网站的数据来删除它们。',
      ],
    },
    {
      title: '指向船运公司的链接',
      paragraphs: ['当您点击“购票”链接或其他指向船运公司的链接时，您选择的班次会包含在链接中，并适用该船运公司自己的隐私政策。'],
    },
    {
      title: '境外数据',
      paragraphs: [
        'Google 可能在美国处理数据。Google LLC 已通过瑞士-美国数据隐私框架（Swiss-US Data Privacy Framework）认证，瑞士联邦委员会认定该框架提供充分的保护。上述其他服务也可能在瑞士境外处理数据；适用其各自的隐私政策。',
      ],
    },
    {
      title: '您的权利',
      paragraphs: [
        '您可以随时询问我们处理了哪些关于您的数据，并要求更正或删除：{mail|info@lacusapp.ch}。由于 Lacus 本身不保存任何个人数据，此类请求大多涉及上述服务，我们会协助您处理。您也可以联系瑞士联邦数据保护和信息专员（{fdpic|FDPIC}）。',
      ],
    },
    {
      title: '应用',
      paragraphs: ['iPhone 和 Android 版 Lacus 应用即将推出；它们将有自己的隐私声明。'],
    },
  ],
};
