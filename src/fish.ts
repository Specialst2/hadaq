export type Localized = { en: string; ar: string }
type Source = { title: string; url: string }
type Photo = { credit: string; license: string; licenseUrl: string; photoSource: string }

export type Fish = Photo & {
  id: string
  name: Localized
  aliases: string[]
  english: string
  scientific: string
  photo: string
  description: Localized
  habitat: Localized
  bait: Localized
  technique: Localized
  restriction: Localized
  /** One-based months from Kuwait angling reports. [] means no verified line-fishing window. */
  months: number[]
  season: Localized
  sources: Source[]
}

const text = (en: string, ar: string): Localized => ({ en, ar })
const source = (title: string, url: string): Source => ({ title, url })
const epa = (pdfPage: number) =>
  source(
    `Fishes of Kuwait · EPA / IUCN · p. ${pdfPage - 10}`,
    `https://epa.gov.kw/Portals/0/pdf/FishesOf%20theKuwait.pdf#page=${pdfPage}`,
  )
const interview = (name: string, article: number) =>
  source(`Al-Anba · بحري · ${name}`, `https://www.alanba.com.kw/${article}/`)

const alKandari = interview('سعد الكندري', 1137541)
const alNajjar = interview('موسى النجار', 1268460)
const alBatti = interview('عبدالعزيز البطي', 772949)
const decision = source(
  'PAAFR 222/2020 · ضوابط صيد الهواة · المادتان ٢ و٣',
  'https://www.alanba.com.kw/1169066/',
)
const kisr = source(
  'KISR · Fathoming the Northwestern Arabian Gulf · §16',
  'https://www.kisr.edu.kw/media/filer_public/d7/f7/d7f77a5e-9ab4-4339-b3f3-057c990d45e1/fathoming_book_20_sep_optimized.pdf#page=110',
)

// The regulation uses total length. Never interpret size or seasonal activity as permission.
const minimum = (cm: number) =>
  text(
    `Decision 222/2020 sets a ${cm} cm minimum from snout to tail tip. Release smaller fish immediately. Use only a hook and line. Check current area restrictions and closures.`,
    `حدّد القرار ٢٢٢ لسنة ٢٠٢٠ الطول الأدنى بـ ${cm} سم من طرف الأنف إلى طرف الذيل. ردّ الأصغر للبحر فوراً. الصيد بالخيط والميدار فقط. راجع مناطق الحظر ومواعيده قبل الطلعة.`,
  )
const netFish = text(
  'KISR describes a commercial net fishery. Recreational anglers may use only hook and line.',
  'يذكر معهد الكويت للأبحاث العلمية صيده التجاري بالشباك. يُسمح للحداقة بالخيط والميدار فقط.',
)
const noBait = text(
  'The sources below give no reliable advice on hook bait in Kuwait.',
  'المصادر الكويتية المذكورة هنا ما تحدد ييم موثوق للحداق.',
)

// Photos are bundled as WebP files. Original credits and specific licenses follow each record.
const licences = {
  'CC0 1.0': 'publicdomain/zero/1.0',
  'CC BY 3.0': 'licenses/by/3.0',
  'CC BY 4.0': 'licenses/by/4.0',
  'CC BY-SA 4.0': 'licenses/by-sa/4.0',
  'CC BY-NC 4.0': 'licenses/by-nc/4.0',
}
const image = (credit: string, license: keyof typeof licences, photoSource: string): Photo => ({
  credit,
  license,
  photoSource,
  licenseUrl: `https://creativecommons.org/${licences[license]}/`,
})
const randall = (speciesId: number, filename: string) =>
  image(
    `J. E. Randall · FishBase · ${filename}.jpg`,
    'CC BY-NC 4.0',
    `https://www.fishbase.se/photos/PicturesSummary.php?ID=${speciesId}&showAll=yes&what=species`,
  )
const iNat = (author: string, license: keyof typeof licences, photoId: number) =>
  image(`${author} · iNaturalist`, license, `https://www.inaturalist.org/photos/${photoId}`)

const entries: Omit<Fish, 'photo'>[] = [
  {
    id: 'subaiti',
    name: text('Subaiti', 'سبيطي'),
    aliases: ['Sobaity bream', 'Sbeity', 'Sbait', 'Muzayzi', 'مزيزي', 'سبيطى'],
    english: 'Sobaity seabream',
    scientific: 'Sparidentex hasta',
    ...image(
      'The Great Mule of Eupatoria · Wikimedia Commons',
      'CC0 1.0',
      'https://commons.wikimedia.org/wiki/File:Sparidentex_hasta.jpg',
    ),
    description: text(
      'Look for a silvery body with fine dark lines and prominent front teeth. Kuwaiti fishers also use the name Muzayzi.',
      'جسمه فضي بخطوط داكنة رفيعة وأسنان أمامية بارزة. ومن أسمائه عند حداقة الكويت «مزيزي».',
    ),
    months: [5, 6, 7, 8, 9, 10, 11, 12],
    season: text(
      'One Kuwait Bay angler reported more catches from late May through December. Others saw Subaiti year-round.',
      'ذكر حدّاق من الجون أن الصيد يكثر من أواخر مايو إلى نهاية ديسمبر. وشافه حداقة غيره طول السنة.',
    ),
    bait: text('Use live zouri, a small baitfish, or strips of fresh fish.', 'زوري حي أو صلاخة سمچ طازجة.'),
    habitat: text('Coastal shallows and moderately deep water.', 'الرقوق والمياه الساحلية متوسطة العمق.'),
    technique: text(
      'Use a baited leader and keep quiet at first light or dusk.',
      'جرّب الرّكة بهدوء مع شقّ النور أو حزة المغرب.',
    ),
    restriction: minimum(30),
    sources: [
      epa(122),
      interview('فواز الرشيدي', 597310),
      interview('حبيب الحمر', 1151115),
      alKandari,
      decision,
    ],
  },
  {
    id: 'hamour',
    name: text('Hamour', 'هامور'),
    aliases: ['Hamoor', 'Hammour', 'Balool', 'Baloul', 'بالول', 'Orange spotted grouper'],
    english: 'Orange-spotted grouper',
    scientific: 'Epinephelus coioides',
    ...image(
      'Totti · Wikimedia Commons',
      'CC BY-SA 4.0',
      'https://commons.wikimedia.org/wiki/File:Epinephelus_coioides_Katsurahama.jpg',
    ),
    description: text(
      'Look for a rounded tail, clusters of orange or rust-colored spots and faint dark bars across the body.',
      'ذيله مستدير وعلى رأسه وجسمه بقع برتقالية تميل للبني. وتظهر على جانبيه أشرطة داكنة خفيفة.',
    ),
    months: [3, 4, 9, 10, 11, 12],
    season: text(
      'The first run falls in March and April. The second starts as the water cools in September and lasts through December.',
      'يكثر صيده في مارس وأبريل. ويكثر مرة ثانية مع أول البراد من سبتمبر إلى ديسمبر.',
    ),
    bait: text('Cuttlefish head or legally sourced live baitfish.', 'راس خثاق أو محاياة من سمچ مسموح بصيده.'),
    habitat: text('Reefs, rock crevices and wrecks.', 'الشعاب المرجانية وشقوق الصخور والطبعانات.'),
    technique: text(
      'Lower a baited handline beside rocks or a wreck as the current slows.',
      'نزّل الدريّة قرب الصخر أو الطبعانة عند وقفة الماية.',
    ),
    restriction: minimum(45),
    sources: [epa(109), interview('يعقوب الكندري', 1388821), alKandari, alBatti, decision],
  },
  {
    id: 'faskar',
    name: text('Faskar', 'فسكر'),
    aliases: ['Faskara', 'Feskar', 'Doublebar bream', 'فسكرة', 'فسكره', 'بنت النوخذة'],
    english: 'Two-bar seabream',
    scientific: 'Acanthopagrus bifasciatus',
    ...iNat('Andrew Deacon', 'CC0 1.0', 334368014),
    description: text(
      'Look for two black bands across the head, silver scales and a yellow tail.',
      'يُعرف بخطّين أسودين واضحين على الرأس، وحراشف فضيّة وذيل أصفر.',
    ),
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    season: text(
      'In southern Kuwait, anglers catch Faskar year-round. They fish deeper reefs in winter.',
      'حداقة الجنوب يصيدون الفسكر طول السنة. وفي الشتاء يقصدون الأرياق الأعمق.',
    ),
    bait: text('Cuttlefish.', 'خثاق.'),
    habitat: text(
      'Coastal reefs, particularly in southern waters.',
      'الشعاب القريبة من الساحل، خصوصاً في بحر الجنوب.',
    ),
    technique: text(
      'Try a baited handline near reefs during neap tides.',
      'حدّق له بالخيط قرب الأرياق في ماية الفساد، وقت ضعف التيار.',
    ),
    restriction: minimum(27),
    sources: [epa(116), interview('بن حبيب', 722531), interview('أبوعلي', 282832), decision],
  },
  {
    id: 'kanaad',
    name: text('Kanaad', 'كنعد'),
    aliases: [
      'Chanad',
      'Chanaad',
      'Chan’ad',
      'Kanad',
      'Kingfish',
      'King fish',
      'جنعد',
      'چنعد',
      'جنعدة',
      'چنعدة',
      'كنعدة',
    ],
    english: 'Narrow-barred Spanish mackerel',
    scientific: 'Scomberomorus commerson',
    ...iNat('Pierre Pericard', 'CC BY 4.0', 527402794),
    description: text(
      'This fast, slender mackerel has wavy bars along its silver sides. Kuwaiti anglers also call it Chanad or Janad.',
      'سمكة سريعة وطويلة، تميّزها الخطوط المتموّجة على جانبيها الفضّيين. يسميها الحداقة أيضاً چنعد أو جنعد.',
    ),
    months: [1, 2, 3, 4, 10, 11, 12],
    season: text(
      'Anglers reported runs from October to April. The fishing ban may extend into October.',
      'يعبر الكنعد من أكتوبر إلى أبريل. قد يمتد الحظر إلى أكتوبر.',
    ),
    bait: text('A flashing metal spoon or trolling lure.', 'قفشة معدنية لمّاعة أو مجرور.'),
    habitat: text(
      'Open coastal water, reef edges and drop-offs.',
      'المياه الساحلية المفتوحة وحواف الشعاب ومناطق تغيّر العمق.',
    ),
    technique: text('Troll in the early morning or late afternoon.', 'جرّب التشخيط أول الصبح أو آخر العصر.'),
    restriction: text(
      'Decision 222/2020 sets a minimum total length of 40 cm. Release smaller fish immediately. In 2021 PAAFR announced a ban from 15 August to mid-October. Check the dates for this year before fishing.',
      'حدّد القرار ٢٢٢ لسنة ٢٠٢٠ الطول الكلي الأدنى بـ 40 سم. ردّ الأصغر للبحر فوراً. أعلنت هيئة الزراعة عام ٢٠٢١ حظراً من ١٥ أغسطس إلى منتصف أكتوبر. تأكد من مواعيد السنة الحالية.',
    ),
    sources: [
      epa(104),
      interview('الشمروخ', 907676),
      interview('العوضي', 881031),
      alKandari,
      decision,
      source(
        'Kuwait Government · حظر الكنعد ٢٠٢١',
        'https://e.gov.kw/sites/kgoarabic/Pages/ApplicationPages/NewsDetail.aspx?nid=995242',
      ),
    ],
  },
  {
    id: 'shaari',
    name: text('Shaari', 'شعري'),
    aliases: ['Sheeri', 'Shari', 'Shaeri', 'Sheri', 'شعرى'],
    english: 'Spangled emperor',
    scientific: 'Lethrinus nebulosus',
    ...iNat('Martin Scheidleder', 'CC BY 4.0', 708862533),
    description: text(
      'Look for blue streaks spreading from the eye. Several emperors share the name Shaari in Kuwait, including Lethrinus lentjan.',
      'لاحظ الخطوط الزرقاء الممتدة من العين. يُطلق اسم الشعري في الكويت على أكثر من نوع، منها أيضاً Lethrinus lentjan.',
    ),
    months: [4, 5, 6, 11, 12],
    season: text(
      'In southern Kuwait, one angler reported runs in November and December and again from April into early June.',
      'ذكر حدّاق من الجنوب أن الشعري يعبر في نوفمبر وديسمبر. ويرجع من أبريل إلى أوائل يونيو.',
    ),
    bait: text('Cuttlefish or shrimp.', 'خثاق أو ربيان.'),
    habitat: text(
      'Coral reefs, seagrass beds and sandy or rocky ground.',
      'الشعاب ومروج الأعشاب البحرية والأقواع الرملية والصخرية.',
    ),
    technique: text('Fish a baited line near reefs or try a jig.', 'حدّق له بالييم قرب الأرياق أو جرّب الجق.'),
    restriction: minimum(30),
    sources: [epa(85), epa(84), alBatti, alNajjar, decision],
  },
  {
    id: 'sikin',
    name: text('Sikin', 'سكن'),
    aliases: ['Sinkan', 'Seken', 'Sikan', 'Sakin', 'Sken', 'كوبيا'],
    english: 'Cobia',
    scientific: 'Rachycentron canadum',
    ...iNat('Matteo Cassella', 'CC BY-SA 4.0', 59256179),
    description: text(
      'Cobia have a broad, flat head and two pale lines along their dark sides. Adults have a longer upper tail lobe.',
      'رأس السكن عريض ومفلطح، وعلى جانبيه الداكنين خطّان فاتحان. ويطول الفص العلوي من الذيل عند البلوغ.',
    ),
    months: [4, 5],
    season: text(
      'One angler trolled for cobia in southern Kuwait in April and May. The season elsewhere remains unconfirmed.',
      'ذكر حدّاق من الجنوب أنه يشخّط للسكن في أبريل ومايو. ما تأكد الموسم في باقي المناطق.',
    ),
    bait: text('An artificial trolling lure.', 'مجرور صناعي.'),
    habitat: text(
      'Open water over reefs and off rocky shores.',
      'المياه المفتوحة فوق الشعاب وقبالة السواحل الصخرية.',
    ),
    technique: text(
      'Troll a lure behind the boat on a hook and line.',
      'التشخيط بالمجرور خلف الطراد بالخيط والميدار.',
    ),
    restriction: text(
      'Decision 222/2020 limits anglers to hook and line. The current size limit for cobia is unconfirmed. Check size limits and closures with PAAFR.',
      'يسمح القرار ٢٢٢ لسنة ٢٠٢٠ للحداقة بالخيط والميدار فقط. الطول الأدنى الحالي للسكن غير مؤكد. راجع هيئة الزراعة للأحجام المسموحة وفترات الحظر.',
    ),
    sources: [epa(98), alKandari, interview('المحمد', 106163), decision],
  },
  {
    id: 'shaam',
    name: text('Shaam', 'شعم'),
    aliases: ['Shaem', 'Sha’am', 'Shaam Asfar', 'شعم أصفر', 'شعم اصفر', 'Yellowfin bream'],
    english: 'Arabian yellowfin seabream',
    scientific: 'Acanthopagrus arabicus',
    ...randall(67314, 'Aclat_u5'),
    description: text(
      'The photo shows a yellow-finned bream. Kuwaiti anglers call several species Shaam. Older Kuwaiti records may group several Gulf species under A. latus.',
      'هذه البطاقة للشعم ذي الزعانف الصفراء. يسمّي الحداقة أكثر من نوع «شعم»، وقد تجمع السجلات الكويتية القديمة أنواعاً خليجية مختلفة تحت اسم A. latus.',
    ),
    months: [1, 2, 3, 11, 12],
    season: text(
      'Anglers used local names. They reported more Shaam from November to February and yellow Shaam into March.',
      'بحسب الأسماء المحلية، يكثر صيد الشعم من نوفمبر إلى فبراير. ويمتد صيد الشعم الأصفر إلى مارس.',
    ),
    bait: text('Peeled shrimp or fish strips.', 'ربيانة مقشّرة أو صلاخة سمچ.'),
    habitat: text('Shallow coastal waters.', 'المياه الساحلية الضحلة.'),
    technique: text(
      'Use light line and a small baited hook over shallow ground.',
      'جرّب خيطاً ناعماً وميداراً صغيراً في الرقوق.',
    ),
    restriction: minimum(30),
    sources: [
      epa(117),
      source('FishBase · Acanthopagrus arabicus', 'https://www.fishbase.se/summary/Acanthopagrus-arabicus'),
      interview('الغديري', 936368),
      interview('يوسف القلوشي', 993873),
      alKandari,
      decision,
    ],
  },
  {
    id: 'sheim',
    name: text('Sheim', 'شيم'),
    aliases: ['Sheem', 'Shima', 'Sheima', 'Fourfinger threadfin', 'شيمة', 'شيمه'],
    english: 'Fourfinger threadfin',
    scientific: 'Eleutheronema tetradactylum',
    ...randall(340, 'Eltet_u3'),
    description: text(
      'Look below each pectoral fin for four long, separate threads. These distinguish Sheim from the similarly named bream, Shaam.',
      'تحت كل زعنفة صدرية أربعة خيوط طويلة منفصلة. بهذه العلامة تميّز الشيمة عن الشعم رغم تشابه الاسمين.',
    ),
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    season: text(
      'Anglers catch Sheim year-round. Peaks vary by area. One angler preferred March to June and another preferred June to December.',
      'الحداقة يصيدون الشيم طول السنة. تختلف الذروة حسب المنطقة. فضّل حدّاق الفترة من مارس إلى يونيو، وآخر من يونيو إلى ديسمبر.',
    ),
    bait: text('Use live baitfish or small sardines known as ouma.', 'عومة أو محاياة.'),
    habitat: text('Sandy or muddy coastal shallows.', 'الرقوق الساحلية الرملية والطينية.'),
    technique: text('Jig or fish live bait in moving water.', 'جرّب الجق أو المحاياة مع جرّة الماية.'),
    restriction: minimum(45),
    sources: [epa(96), alNajjar, alKandari, interview('عبداللطيف بوشاهين', 1361700), decision],
  },
  {
    id: 'nuwaibi',
    name: text('Nuwaibi', 'نويبي'),
    aliases: ['Newaiby', 'Nuwabi', 'Nowaibi', 'Tigertooth', 'نوّيبي', 'نويبية'],
    english: 'Tigertooth croaker',
    scientific: 'Otolithes ruber',
    ...image(
      'Dinh D. Tran · FiMSeA · Wikimedia Commons',
      'CC BY 3.0',
      'https://commons.wikimedia.org/wiki/File:OtolithRuberDinhDTran.jpg',
    ),
    description: text(
      'Look for prominent canine teeth at the front of both jaws. This slim fish sometimes has a golden sheen on its silver sides.',
      'جسمه نحيل وأنيابه بارزة في مقدمة الفكّين. وعلى جانبيه الفضّيين لمعة ذهبية أحياناً.',
    ),
    months: [1, 2, 11, 12],
    season: text(
      'Northern anglers catch more Nuwaibi from November through February. They see it in other months too.',
      'يكثر صيد النويبي في الشمال بين نوفمبر وفبراير. ويشوفونه الحداقة في باقي الشهور بعد.',
    ),
    bait: text('Shrimp, sardine or cuttlefish.', 'ربيان أو عومة أو خثاق.'),
    habitat: text(
      'Near the seabed over coastal sand, rock or mud.',
      'قرب القاع الرملي أو الصخري أو الطيني في المياه الساحلية.',
    ),
    technique: text(
      'Try a baited handline or a jig at slack water.',
      'جرّب الخيط بالييم أو الجق عند وقفة الماية.',
    ),
    restriction: minimum(27),
    sources: [epa(100), alNajjar, alBatti, decision],
  },
  {
    id: 'nagroor',
    name: text('Nagroor', 'نقرور'),
    aliases: ['Naqroor', 'Nagror', 'Javelin grunter', 'نقروّر'],
    english: 'Javelin grunt',
    scientific: 'Pomadasys kaakan',
    ...randall(6006, 'Pokaa_u1'),
    description: text(
      'This small-mouthed grunt has two pores and a central pit under the chin. Adults are often golden green above and silver below.',
      'فمه صغير وتحت ذقنه فتحتان وبينهما نقرة. يميل ظهر السمكة البالغة إلى الأخضر الذهبي وبطنها فضّي.',
    ),
    months: [3, 4, 5, 6, 7, 8, 9, 10],
    season: text(
      'One angler reported catches from mid-March to October. He starts over mud and fishes reefs and wrecks later in the season.',
      'ذكر حدّاق أنه يصيد النقرور من منتصف مارس إلى أكتوبر. يبدأ بالأطيان، وبعدين يقصد الأرياق والطبعانات.',
    ),
    bait: text('Shrimp or cuttlefish.', 'ربيان أو خثاق.'),
    habitat: text(
      'Muddy bottoms, coastal rocks and coral reefs.',
      'الأقواع الطينية والصخور الساحلية والشعاب المرجانية.',
    ),
    technique: text(
      'Try hook and line over mud or jig near structure.',
      'حدّق بالخيط فوق الأطيان أو جرّب الجق قرب الطبعانات.',
    ),
    restriction: minimum(40),
    sources: [epa(82), interview('التويتان', 1263030), alNajjar, decision],
  },
  {
    id: 'zubaidi',
    name: text('Zubaidi', 'زبيدي'),
    aliases: ['Zobaidy', 'Zubaidy', 'Zubaidy pomfret', 'زبيدى', 'Pampus candidus'],
    english: 'Silver pomfret',
    scientific: 'Pampus argenteus',
    ...randall(491, 'Paarg_u0'),
    description: text(
      'Look for a flat silver body and a deeply forked tail. The name follows the Kuwait EPA and the Kuwait Bay photo record. DNA research by Wei and colleagues found P. candidus in the Gulf and questioned the identification as P. argenteus.',
      'جسم الزبيدي فضي مفلطح وذيله مشقوق بعمق. اتبعنا تسمية هيئة البيئة وسجل الصورة من جون الكويت. رصد وي وزملاؤه النوع P. candidus في الخليج وشكّكوا في التصنيف السابق P. argenteus.',
    ),
    months: [],
    season: text(
      'Kuwait University recorded females spawning between May and August. The recreational fishing season remains unconfirmed.',
      'رصدت جامعة الكويت وضع الإناث للبيض من مايو إلى أغسطس. موسم صيد الهواة غير مؤكد.',
    ),
    bait: noBait,
    habitat: text(
      'Schools over muddy ground in northern Kuwaiti waters.',
      'أسراب فوق الأقواع الطينية في شمال المياه الكويتية.',
    ),
    technique: netFish,
    restriction: text(
      'Seasonal bans apply. A commercial reopening does not establish permission for anglers. Decision 222/2020 bars anglers from catching or carrying species not caught with hook and line. Check with PAAFR first.',
      'يخضع الزبيدي لحظر موسمي. فتح الصيد التجاري لا يعني السماح للحداقة. يحظر القرار ٢٢٢ لسنة ٢٠٢٠ على الهواة صيد أو حمل الأنواع التي لا تُصاد بالخيط والميدار. راجع هيئة الزراعة أولاً.',
    ),
    sources: [
      epa(124),
      kisr,
      source(
        'Kuwait University · تكاثر الزبيدي',
        'https://pure.ku.edu.kw/en/publications/reproductive-biology-of-the-silver-pomfret-pampus-argenteuseuphra/',
      ),
      source('Wei et al. · Pampus DNA, 2022', 'https://doi.org/10.3389/fmars.2022.1050386'),
      source('KUNA · موسم الزبيدي ٢٠٢٢', 'https://www.kuna.net.kw/ar/News?newsId=3046155'),
      decision,
    ],
  },
  {
    id: 'maid',
    name: text('Maid', 'ميد'),
    aliases: [
      'Mayda',
      'Meid',
      'Meed',
      'Maida',
      'Klunzinger',
      'Klunzinger’s mullet',
      'Eastern keeled mullet',
      'Liza klunzingeri',
      'ميدة',
      'ميده',
    ],
    english: "Klunzinger's mullet",
    scientific: 'Planiliza klunzingeri',
    ...randall(46376, 'Liklu_u1'),
    description: text(
      'Look for raised ridges on the scales ahead of the first dorsal fin. Older Kuwaiti studies call this coastal mullet Liza klunzingeri.',
      'من أسماك البوري الساحلية. على حراشف ظهره قبل الزعنفة الظهرية الأولى نتوءات طولية. يرد في الدراسات الكويتية الأقدم باسم Liza klunzingeri.',
    ),
    months: [],
    season: text(
      'Kuwait University recorded spawning between November and March. The recreational fishing season remains unconfirmed.',
      'رصدت جامعة الكويت وضع البيض من نوفمبر إلى مارس. موسم صيد الهواة غير مؤكد.',
    ),
    bait: noBait,
    habitat: text(
      'Shallow coastal water, especially in the north of Kuwait.',
      'المياه الضحلة القريبة من الساحل، خصوصاً في شمال الكويت.',
    ),
    technique: netFish,
    restriction: text(
      'Seasonal closures and special permits apply. The 2025 Kuwait Bay exception was limited. Decision 222/2020 bars anglers from catching or carrying species not caught with hook and line. Confirm current rules with PAAFR.',
      'يخضع الميد لفترات حظر وتصاريح خاصة. كان استثناء الجون في ٢٠٢٥ محدوداً. يحظر القرار ٢٢٢ لسنة ٢٠٢٠ على الهواة صيد أو حمل الأنواع التي لا تُصاد بالخيط والميدار. تأكد من هيئة الزراعة.',
    ),
    sources: [
      epa(89),
      kisr,
      source(
        'Kuwait University · تكاثر الميد',
        'https://pure.ku.edu.kw/en/publications/reproductive-cycle-in-the-male-and-female-grey-mullet-liza-klunzi/',
      ),
      source('KUNA · موسم الميد ٢٠٢١', 'https://www.kuna.net.kw/ar/News?newsId=2979291'),
      source('KUNA · استثناء الجون ٢٠٢٥', 'https://www.kuna.net.kw/ar/News?newsId=3251336'),
      decision,
    ],
  },
]

export const fish: Fish[] = entries.map((entry) => ({ ...entry, photo: `/fish/${entry.id}.webp` }))
