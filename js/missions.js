(function(){

const mm = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');

window.MISSIONS = [
  {
    id: 501, n: 1, title: 'Учебка', place: 'Полігон бригади',
    env: 'autumn', seed: 11, drone: 'fpv', mode: 'rings',
    brief: 'Новобранцю, на зв\'язку Ріно! Спершу політ крізь кільця. Тримай швидкість, не чіпляй дерева й дроти. Час іде!',
    pose: 'point',
    start: { x: -380, z: 300, alt: 18 },
    rings: [[-300, 230, 14], [-210, 170, 22], [-120, 150, 12], [-30, 90, 30], [40, 10, 18], [90, -80, 10], [40, -170, 24], [-60, -210, 16], [-160, -170, 12], [-230, -80, 20]],
    villages: [{ x: 120, z: 120, n: 7, r: 50 }],
    lines: [[-200, 260, 160, -40]],
    roads: [[[-480, 40], [-200, 60], [0, 20], [200, -40], [480, -60]]],
    battery: 100, time: 150,
    stars: r => r.time < 70 ? 3 : r.time < 100 ? 2 : 1,
    goal: 'Пролетіти всі 10 кілець',
    hint3: t => 'Швидше за 1:10: 3 зірки'
  },
  {
    id: 502, n: 2, title: 'Перший скид', place: 'Лісосмуга біля Роботиного',
    env: 'autumn', seed: 23, drone: 'bomber', mode: 'drop',
    brief: 'Тепер працюємо «Мавіком» зі скидом. Розвідка знайшла три ворожі позиції. Наводь приціл на ціль і тисни «СКИД». Не опускайся низько, бо помітять і зіб\'ють!',
    pose: 'think',
    start: { x: -300, z: 260, alt: 70, yaw: -0.8 },
    targets: [
      { t: 'dugout', x: 40, z: 60, sh: 1 }, { t: 'mortar', x: 120, z: -20, sh: 1 }, { t: 'crates', x: 10, z: -90, sh: 0 }
    ],
    need: 3, ammo: 6, wind: [0, 0],
    villages: [{ x: 230, z: 160, n: 6, r: 45 }],
    roads: [[[-480, -150], [-150, -120], [100, -160], [480, -220]]],
    lines: [[-480, 120, 480, 180]],
    battery: 100, time: 240,
    stars: r => r.used <= 3 ? 3 : r.used <= 5 ? 2 : 1,
    goal: 'Знищити 3 позиції · 6 скидів',
    hint3: () => '3 влучання з 3 скидів: 3 зірки'
  },
  {
    id: 503, n: 3, title: 'Колона', place: 'Зимова дорога на Покровськ',
    env: 'winter', seed: 37, drone: 'bomber', mode: 'drop',
    brief: 'Ворожа колона рухається дорогою до лісу. Маєш 7 скидів. Знищ щонайменше три машини, поки вони не сховалися. Дме вітер, бери поправку!',
    pose: 'point',
    start: { x: -260, z: -60, alt: 75, yaw: 0.2 },
    convoy: { path: [[420, 300], [250, 230], [120, 120], [40, 0], [-60, -110], [-200, -240], [-330, -400]], types: ['bmp', 'truck', 'tank', 'truck'], speed: 5.2, gap: 20, delay: 4 },
    need: 3, ammo: 7, wind: [1.6, 0.8],
    villages: [{ x: 170, z: -150, n: 8, r: 55 }],
    forests: [[-300, -380, 140]],
    lines: [[-480, 200, 300, 480]],
    battery: 100, time: 200,
    stars: r => r.destroyed >= 4 ? 3 : r.used <= 5 ? 2 : 1,
    goal: 'Знищити 3 з 4 машин · 7 скидів',
    hint3: () => 'Усі 4 машини: 3 зірки'
  },
  {
    id: 504, n: 4, title: 'Крізь РЕБ', place: 'Позиції під Торецьком',
    env: 'dusk', seed: 51, drone: 'fpv', mode: 'kamikaze',
    brief: 'Головне завдання: «Град», що б\'є по наших. Його прикривають станції РЕБ. Лети низько: біля землі РЕБ майже не дістає. Один дрон на одну ціль. Удачі!',
    pose: 'salute',
    start: { x: -420, z: 0, alt: 25, yaw: 0 },
    targets: [{ t: 'mlrs', x: 330, z: 40, main: 1 }, { t: 'truck', x: 300, z: 90 }, { t: 'bmp', x: 360, z: -30 }],
    reb: [[-150, 30, 95], [10, -60, 110], [140, 80, 100], [250, -60, 80]],
    need: 1, mainOnly: true,
    villages: [{ x: 60, z: 160, n: 9, r: 60 }, { x: 200, z: -170, n: 6, r: 45 }],
    lines: [[-480, -140, 480, -100]],
    roads: [[[-480, 200], [-100, 140], [200, 170], [480, 130]]],
    battery: 100, time: 120,
    stars: r => r.time < 35 && r.battery > 55 ? 3 : r.time < 55 ? 2 : 1,
    goal: 'Уразити «Град» FPV-дроном',
    hint3: () => 'Швидше за 0:35 і заряд > 55%: 3 зірки'
  },
  {
    id: 505, n: 5, title: 'Нічне полювання', place: 'Ніч. Запорізький напрямок',
    env: 'night', seed: 67, drone: 'bomber', mode: 'drop', thermal: true,
    brief: 'Ніч, ворог думає, що його не видно. Але в нас тепловізор! Гарячі двигуни світяться білим. Чотири цілі, вісім скидів. І обережно з РЕБом.',
    pose: 'salute',
    start: { x: -320, z: -280, alt: 80, yaw: 0.75 },
    targets: [
      { t: 'tank', x: 60, z: -40, sh: 1 }, { t: 'bmp', x: 130, z: 60, sh: 1 }, { t: 'mlrs', x: -20, z: 120, sh: 0 }, { t: 'tank', x: 200, z: -110, sh: 1 }
    ],
    reb: [[-100, -120, 90]],
    need: 4, ammo: 8, wind: [-1.2, 1.0],
    villages: [{ x: -150, z: 140, n: 7, r: 50 }],
    roads: [[[-480, 20], [-100, 10], [100, 0], [480, 40]]],
    lines: [[-480, -60, 480, -200]],
    battery: 100, time: 300,
    stars: r => r.used <= 5 ? 3 : r.used <= 7 ? 2 : 1,
    goal: 'Знищити 4 цілі · 8 скидів',
    hint3: () => '4 цілі за 5 скидів: 3 зірки'
  }
  ,{
    id: 506, n: 6, title: 'Лісова засідка', place: 'Узлісся під Кремінною',
    env: 'autumn', seed: 83, drone: 'fpv', mode: 'kamikaze', drones: 3,
    brief: 'Три ворожі танки сховалися на узліссі. У тебе три FPV-дрони, по одному на ціль. Заходь низько між деревами, щоб не помітили!',
    pose: 'point',
    start: { x: -400, z: -220, alt: 22 },
    targets: [{ t: 'tank', x: 150, z: -60 }, { t: 'tank', x: 210, z: 40 }, { t: 'tank', x: 120, z: 120 }],
    need: 3, forests: [[230, 0, 120], [60, 200, 90]],
    villages: [{ x: -150, z: 180, n: 6, r: 45 }],
    lines: [[-480, 40, 480, -20]], roads: [[[-480, -120], [0, -150], [480, -100]]],
    battery: 100, time: 220,
    stars: r => r.drones <= 3 && r.time < 90 ? 3 : r.time < 140 ? 2 : 1,
    goal: 'Знищити 3 танки · 3 дрони', hint3: () => 'Кожен дрон у ціль, швидше за 1:30: 3 зірки'
  },
  {
    id: 507, n: 7, title: 'Перехоплення', place: 'Небо над Харковом',
    env: 'winter', seed: 97, drone: 'fpv', mode: 'kamikaze', drones: 3,
    brief: 'Тривога! Три Шахеди летять на місто. Ти дрон-перехоплювач. Підіймайся на їхню висоту й тарань. Жоден не має долетіти!',
    pose: 'salute',
    start: { x: -330, z: 0, alt: 35 },
    flyers: { speed: 17, list: [
      { path: [[470, -120, 70], [100, -60, 65], [-420, 10, 60]], delay: 0 },
      { path: [[470, 160, 80], [120, 60, 70], [-420, -10, 60]], delay: 14 },
      { path: [[470, 20, 55], [150, 0, 60], [-420, 0, 55]], delay: 28 } ] },
    need: 3,
    villages: [{ x: -380, z: 0, n: 14, r: 80 }],
    roads: [[[-480, 120], [-300, 40], [0, 30], [480, 90]]],
    battery: 100, time: 160,
    stars: r => r.drones <= 3 && r.time < 75 ? 3 : r.time < 110 ? 2 : 1,
    goal: 'Збити 3 Шахеди · 3 дрони', hint3: () => 'Усі три за 3 дрони швидше 1:15: 3 зірки'
  },
  {
    id: 508, n: 8, title: 'Переправа', place: 'Берег Осколу',
    env: 'dusk', seed: 109, drone: 'bomber', mode: 'drop',
    brief: 'Ворог готує переправу: техніка й міномет біля села. Вітер сильний, тож дивись на стрілку вітру і бери поправку.',
    pose: 'think',
    start: { x: -300, z: 280, alt: 75 },
    targets: [{ t: 'bmp', x: 60, z: 20, sh: 1 }, { t: 'truck', x: 110, z: -40 }, { t: 'tank', x: -20, z: -80, sh: 1 }, { t: 'mortar', x: 140, z: 70, sh: 1 }],
    need: 4, ammo: 7, wind: [2.2, -1.2],
    villages: [{ x: 200, z: -150, n: 9, r: 55 }],
    roads: [[[-480, -10], [-100, 0], [100, -10], [480, 30]]], lines: [[-480, 160, 480, 120]],
    battery: 100, time: 260,
    stars: r => r.used <= 5 ? 3 : r.used <= 6 ? 2 : 1,
    goal: 'Знищити 4 цілі · 7 скидів', hint3: () => '4 цілі за 5 скидів: 3 зірки'
  },
  {
    id: 509, n: 9, title: 'Нічна траса', place: 'Ніч. Полігон',
    env: 'night', seed: 131, drone: 'fpv', mode: 'rings', thermal: true,
    brief: 'Нічне тренування з тепловізором. 12 кілець, ліс і дроти. Тримай рівний темп, бо вночі дерева з\'являються раптово!',
    pose: 'think',
    start: { x: -400, z: -300, alt: 16 },
    rings: [[-330, -240, 16], [-250, -190, 12], [-170, -200, 20], [-90, -140, 14], [-40, -60, 24], [20, 20, 12], [90, 60, 18], [170, 40, 26], [230, -40, 14], [190, -130, 12], [100, -170, 20], [10, -220, 16]],
    villages: [{ x: 120, z: 150, n: 7, r: 50 }], lines: [[-480, -100, 480, -180]],
    roads: [[[-480, 100], [0, 80], [480, 120]]],
    battery: 100, time: 170,
    stars: r => r.time < 85 ? 3 : r.time < 115 ? 2 : 1,
    goal: 'Пролетіти 12 кілець уночі', hint3: () => 'Швидше за 1:25: 3 зірки'
  },
  {
    id: 510, n: 10, title: 'Рухома ціль', place: 'Траса під Вугледаром',
    env: 'winter', seed: 149, drone: 'fpv', mode: 'kamikaze', drones: 3,
    brief: 'Колона йде трасою на повній швидкості. Наздожени й уразь хоча б дві машини. Бери ціль з упередженням, вони ж рухаються!',
    pose: 'point',
    start: { x: -380, z: 260, alt: 25 },
    convoy: { path: [[440, -380], [250, -250], [100, -120], [-50, 0], [-200, 120], [-420, 300]], types: ['tank', 'bmp', 'tank'], speed: 7, gap: 22, delay: 2 },
    need: 2, villages: [{ x: 160, z: 150, n: 7, r: 50 }], lines: [[-480, -200, 480, 0]],
    battery: 100, time: 180,
    stars: r => r.destroyed >= 3 ? 3 : r.drones <= 2 ? 2 : 1,
    goal: 'Знищити 2 з 3 машин · 3 дрони', hint3: () => 'Усі 3 машини: 3 зірки'
  },
  {
    id: 511, n: 11, title: 'Склад БК', place: 'Посадка біля Бахмута',
    env: 'autumn', seed: 163, drone: 'bomber', mode: 'drop',
    brief: 'Розвідка знайшла склад боєкомплекту: шість точок. Поруч РЕБ, тож у купол надовго не залітай. Кожен скид на вагу золота!',
    pose: 'think',
    start: { x: 320, z: 300, alt: 80 },
    targets: [{ t: 'crates', x: -40, z: -30 }, { t: 'crates', x: -10, z: -70 }, { t: 'dugout', x: 30, z: -20, sh: 1 }, { t: 'crates', x: -70, z: 20 }, { t: 'mortar', x: 40, z: 40, sh: 1 }, { t: 'crates', x: -60, z: -110 }],
    reb: [[120, 120, 80]],
    need: 6, ammo: 9, wind: [0.6, 0.4],
    villages: [{ x: -250, z: 200, n: 8, r: 55 }], roads: [[[-480, -220], [0, -200], [480, -260]]], lines: [[-480, 90, 480, 260]],
    battery: 100, time: 300,
    stars: r => r.used <= 7 ? 3 : r.used <= 8 ? 2 : 1,
    goal: 'Знищити 6 точок · 9 скидів', hint3: () => 'Усі 6 за 7 скидів: 3 зірки'
  },
  {
    id: 512, n: 12, title: 'Під щільним РЕБом', place: 'Ніч. Авдіївський напрямок',
    env: 'night', seed: 179, drone: 'fpv', mode: 'kamikaze', thermal: true, drones: 2,
    brief: '«Град» за шістьма станціями РЕБ. Вночі, з тепловізором. Шукай прогалини між куполами й тримайся низько. Два дрони, дві спроби.',
    pose: 'salute',
    start: { x: -420, z: -40, alt: 18 },
    targets: [{ t: 'mlrs', x: 340, z: 10, main: 1 }, { t: 'truck', x: 310, z: 60 }],
    reb: [[-200, -60, 90], [-80, 60, 95], [40, -70, 100], [140, 80, 90], [220, -40, 85], [300, 120, 70]],
    need: 1, mainOnly: true,
    villages: [{ x: 0, z: 220, n: 8, r: 55 }], lines: [[-480, -200, 480, -150]],
    battery: 100, time: 150,
    stars: r => r.drones <= 1 && r.time < 45 ? 3 : r.drones <= 1 ? 2 : 1,
    goal: 'Уразити «Град» · 2 дрони', hint3: () => 'З першого дрона швидше за 0:45: 3 зірки'
  },
  {
    id: 513, n: 13, title: 'Нічні Шахеди', place: 'Ніч. Небо над Одесою',
    env: 'night', seed: 191, drone: 'fpv', mode: 'kamikaze', thermal: true, drones: 4,
    brief: 'Масована атака: п\'ять Шахедів з моря. Гарячі двигуни добре видно в тепловізор. Збий щонайменше чотири!',
    pose: 'salute',
    start: { x: -320, z: 40, alt: 40 },
    flyers: { speed: 18, list: [
      { path: [[470, -200, 75], [150, -80, 70], [-420, 30, 60]], delay: 0 },
      { path: [[470, 100, 60], [100, 40, 65], [-420, 60, 60]], delay: 9 },
      { path: [[470, 300, 85], [180, 150, 75], [-420, 0, 65]], delay: 18 },
      { path: [[470, -50, 50], [120, -30, 55], [-420, 40, 55]], delay: 27 },
      { path: [[470, 200, 70], [160, 100, 70], [-420, 80, 60]], delay: 36 } ] },
    need: 4,
    villages: [{ x: -390, z: 40, n: 14, r: 80 }], roads: [[[-480, -150], [0, -120], [480, -160]]],
    battery: 100, time: 200,
    stars: r => r.destroyed >= 5 ? 3 : r.drones <= 4 ? 2 : 1,
    goal: 'Збити 4 з 5 Шахедів · 4 дрони', hint3: () => 'Усі 5: 3 зірки'
  },
  {
    id: 514, n: 14, title: 'Зимова колона', place: 'Сніги під Куп\'янськом',
    env: 'winter', seed: 211, drone: 'bomber', mode: 'drop',
    brief: 'Велика колона з шести машин. Знищ щонайменше п\'ять, поки не дійшли до лісу. Вітер поривчастий, скидів мало!',
    pose: 'point',
    start: { x: -280, z: 40, alt: 80 },
    convoy: { path: [[440, 360], [300, 240], [160, 140], [40, 30], [-60, -80], [-180, -220], [-330, -420]], types: ['tank', 'bmp', 'truck', 'mlrs', 'truck', 'bmp'], speed: 5.5, gap: 19, delay: 3 },
    need: 5, ammo: 9, wind: [2.4, 1.2],
    villages: [{ x: 200, z: -60, n: 8, r: 55 }], forests: [[-320, -400, 130]], lines: [[-480, 250, 260, 480]],
    battery: 100, time: 240,
    stars: r => r.destroyed >= 6 ? 3 : r.used <= 7 ? 2 : 1,
    goal: 'Знищити 5 з 6 машин · 9 скидів', hint3: () => 'Усі 6 машин: 3 зірки'
  },
  {
    id: 515, n: 15, title: 'Штаб', place: 'Фінал. Сутінки над Токмаком',
    env: 'dusk', seed: 227, drone: 'fpv', mode: 'kamikaze', drones: 4,
    brief: 'Фінальна операція «Неба». Ворожий штаб і три танки охорони під РЕБом. Чотири дрони на чотири цілі. Слава Україні!',
    pose: 'salute',
    start: { x: -420, z: 200, alt: 22 },
    targets: [{ t: 'hq', x: 320, z: -60 }, { t: 'tank', x: 270, z: -10 }, { t: 'tank', x: 360, z: 10 }, { t: 'tank', x: 300, z: -130 }],
    reb: [[-120, 130, 90], [80, 40, 100], [200, -150, 90]],
    need: 4, villages: [{ x: 100, z: 230, n: 10, r: 60 }, { x: 380, z: 200, n: 6, r: 45 }],
    lines: [[-480, -60, 480, 60]], roads: [[[-480, -200], [0, -180], [480, -220]]],
    battery: 100, time: 260,
    stars: r => r.drones <= 4 && r.time < 150 ? 3 : r.time < 200 ? 2 : 1,
    goal: 'Знищити штаб і 3 танки · 4 дрони', hint3: () => 'Кожен дрон у ціль, швидше 2:30: 3 зірки'
  }
  ,{
    id: 516, n: 16, title: 'Річкова переправа', place: 'Дніпро під Херсоном',
    env: 'autumn', seed: 241, drone: 'bomber', mode: 'drop',
    brief: 'Ворог переправляє ДРГ на човнах. Чотири човни йдуть за течією. Скидай на випередження, вода промахів не прощає!',
    pose: 'point',
    start: { x: -260, z: 240, alt: 70 },
    rivers: [{ path: [[-480, -120], [-250, -60], [-80, -90], [80, 10], [250, 60], [480, 140]], w: 28 }],
    convoy: { water: true, path: [[480, 140], [250, 60], [80, 10], [-80, -90], [-250, -60], [-480, -120]], types: ['boat', 'boat', 'boat', 'boat'], speed: 4.6, gap: 32, delay: 2 },
    need: 3, ammo: 7, wind: [0.8, 0.4],
    villages: [{ x: 150, z: 220, n: 8, r: 50 }, { x: -200, z: -230, n: 6, r: 40 }],
    roads: [[[-480, 260], [0, 230], [480, 300]]], lines: [[-480, 180, 480, 230]],
    battery: 100, time: 230,
    stars: r => r.destroyed >= 4 ? 3 : r.used <= 5 ? 2 : 1,
    goal: 'Знищити 3 з 4 човнів · 7 скидів', hint3: () => 'Усі 4 човни: 3 зірки'
  },
  {
    id: 517, n: 17, title: 'Міст', place: 'Міст через Сіверський Донець',
    env: 'dusk', seed: 257, drone: 'fpv', mode: 'kamikaze', drones: 4,
    brief: 'По цьому мосту ворог возить боєкомплект. Одним дроном міст не взяти, потрібно три влучання в настил. Його прикриває РЕБ. Заходь над водою!',
    pose: 'think',
    start: { x: -420, z: -260, alt: 22 },
    rivers: [{ path: [[-480, 60], [-200, 20], [0, 40], [200, -20], [480, 10]], w: 26 }],
    targets: [{ t: 'bridge', x: 0, z: 40, rot: -1.67, hp: 3, main: 1 }, { t: 'truck', x: 20, z: 110 }, { t: 'bmp', x: -25, z: -50 }],
    reb: [[-160, -120, 85], [120, -80, 90]],
    need: 1, mainOnly: true,
    villages: [{ x: 90, z: 180, n: 9, r: 55 }, { x: -120, z: -200, n: 6, r: 40 }],
    roads: [[[-15, -480], [-8, -60], [0, 10]], [[0, 70], [15, 200], [30, 480]]], lines: [[-480, 250, 480, 200]],
    battery: 100, time: 240,
    stars: r => r.drones <= 3 ? 3 : r.drones <= 4 ? 2 : 1,
    goal: 'Зруйнувати міст (3 влучання) · 4 дрони', hint3: () => 'Міст за 3 дрони: 3 зірки'
  },
  {
    id: 518, n: 18, title: 'Ешелон', place: 'Залізниця під Луганськом',
    env: 'winter', seed: 271, drone: 'fpv', mode: 'kamikaze', drones: 4,
    brief: 'Ешелон з паливом і снарядами! Уразь локомотив і цистерни, вибухнуть так, що буде видно з Києва. Поїзд не чекає!',
    pose: 'point',
    start: { x: -320, z: -230, alt: 26 },
    rail: [[-480, 200], [-200, 150], [0, 60], [200, -60], [480, -140]],
    convoy: { rail: true, path: [[480, -140], [200, -60], [0, 60], [-200, 150], [-480, 200]], types: ['loco', 'wagon', 'fuel', 'wagon', 'fuel'], speed: 8, gap: 12.5, delay: 3 },
    need: 3,
    villages: [{ x: 160, z: 160, n: 8, r: 55 }], lines: [[-480, -60, 480, 80]], roads: [[[-480, -300], [0, -280], [480, -320]]],
    battery: 100, time: 170,
    stars: r => r.destroyed >= 4 ? 3 : r.drones <= 3 ? 2 : 1,
    goal: 'Знищити 3 вагони ешелону · 4 дрони', hint3: () => '4 вагони і більше: 3 зірки'
  },
  {
    id: 519, n: 19, title: 'Оптоволокно', place: 'Сутінки під Часовим Яром',
    env: 'dusk', seed: 283, drone: 'fpv', mode: 'kamikaze', drones: 2, fiber: 950,
    brief: 'Тут РЕБ на кожному кроці, звичайний дрон не долетить. Беремо дрон на оптоволокні: його не глушать! Але кабель лише 950 метрів. Не залітай далі.',
    pose: 'think',
    start: { x: -400, z: 10, alt: 20 },
    targets: [{ t: 'gun', x: 300, z: -40, sh: 0 }, { t: 'gun', x: 330, z: 50, sh: 0 }],
    reb: [[-220, -30, 110], [-60, 60, 120], [90, -70, 120], [220, 30, 110], [320, 120, 90]],
    need: 2,
    villages: [{ x: 0, z: -200, n: 8, r: 55 }], lines: [[-480, 140, 480, 200]], roads: [[[-480, -100], [0, -60], [480, -120]]],
    battery: 100, time: 200,
    stars: r => r.drones <= 2 && r.time < 70 ? 3 : r.time < 120 ? 2 : 1,
    goal: 'Знищити 2 гаубиці · оптоволокно 950 м', hint3: () => 'Швидше за 1:10: 3 зірки'
  },
  {
    id: 520, n: 20, title: 'Вертушка', place: 'Небо над Ізюмом',
    env: 'autumn', seed: 293, drone: 'fpv', mode: 'kamikaze', drones: 4,
    brief: 'Ворожі гелікоптери летять низько над лісом, а за ними Шахеди. Тарань усіх. Гелікоптер великий, але швидко маневрує!',
    pose: 'salute',
    start: { x: -330, z: 40, alt: 30 },
    flyers: { speed: 14, list: [
      { t: 'heli', path: [[470, -150, 28], [150, -60, 30], [-100, 0, 26], [-420, 60, 30]], delay: 0, speed: 13 },
      { t: 'heli', path: [[470, 220, 35], [150, 120, 32], [-120, 60, 30], [-420, 20, 32]], delay: 10, speed: 13 },
      { path: [[470, 20, 65], [100, 10, 60], [-420, 40, 55]], delay: 20, speed: 17 },
      { path: [[470, -60, 70], [120, -20, 65], [-420, 0, 60]], delay: 28, speed: 17 } ] },
    need: 4, villages: [{ x: -400, z: 40, n: 12, r: 70 }], roads: [[[-480, -150], [0, -120], [480, -160]]],
    battery: 100, time: 190,
    stars: r => r.drones <= 4 && r.time < 100 ? 3 : r.drones <= 5 ? 2 : 1,
    goal: 'Збити 2 гелікоптери і 2 Шахеди · 4 дрони', hint3: () => 'Усіх за 4 дрони швидше 1:40: 3 зірки'
  },
  {
    id: 521, n: 21, title: 'Панцир', place: 'Зимові поля під Сватовим',
    env: 'winter', seed: 307, drone: 'fpv', mode: 'kamikaze', drones: 4,
    brief: 'ЗРК «Панцир» збиває все, що летить високо. Почуєш писк захоплення, одразу вниз, до землі! Спершу знищ ЗРК, потім танки.',
    pose: 'think',
    start: { x: -420, z: 180, alt: 14 },
    targets: [{ t: 'sam', x: 220, z: -20 }, { t: 'tank', x: 280, z: 40 }, { t: 'tank', x: 300, z: -80 }, { t: 'bmp', x: 250, z: 100 }],
    need: 4, villages: [{ x: 0, z: 0, n: 9, r: 55 }], forests: [[100, 120, 90]], lines: [[-480, -80, 480, -40]], roads: [[[-480, 300], [0, 250], [480, 290]]],
    battery: 100, time: 240,
    stars: r => r.drones <= 4 && r.time < 140 ? 3 : r.time < 190 ? 2 : 1,
    goal: 'Знищити ЗРК і 3 одиниці техніки · 4 дрони', hint3: () => 'Кожен дрон у ціль, швидше 2:20: 3 зірки'
  },
  {
    id: 522, n: 22, title: 'Нічна артилерія', place: 'Ніч. Під Вугледаром',
    env: 'night', seed: 317, drone: 'bomber', mode: 'drop', thermal: true,
    brief: 'Гаубиці б\'ють по наших позиціях щоночі. Спалахи пострілів видно здалеку! Спробуй і нічне бачення: кнопка ТПВ перемикає режими.',
    pose: 'salute',
    start: { x: -320, z: 260, alt: 80 },
    targets: [{ t: 'gun', x: 40, z: -30, sh: 1 }, { t: 'gun', x: 90, z: 20, sh: 1 }, { t: 'gun', x: 140, z: -40, sh: 1 }, { t: 'truck', x: 70, z: -90 }],
    reb: [[-120, 100, 85]],
    need: 4, ammo: 8, wind: [-0.8, 1.2],
    villages: [{ x: -200, z: -150, n: 7, r: 50 }], roads: [[[-480, -60], [0, -100], [480, -60]]], lines: [[-480, 140, 480, 60]],
    battery: 100, time: 300,
    stars: r => r.used <= 5 ? 3 : r.used <= 7 ? 2 : 1,
    goal: 'Знищити 3 гаубиці й вантажівку · 8 скидів', hint3: () => '4 цілі за 5 скидів: 3 зірки'
  },
  {
    id: 523, n: 23, title: 'Окопи', place: 'Лінія фронту під Роботиним',
    env: 'autumn', seed: 331, drone: 'bomber', mode: 'drop',
    brief: 'Ворожа лінія окопів: бліндажі й міномет. Окопи вузькі, цілься точно. І не висни низько, бо з окопів стріляють!',
    pose: 'point',
    start: { x: -300, z: -280, alt: 75 },
    trenches: [[[-160, -60], [-110, -30], [-60, -55], [-10, -20], [40, -45], [90, -15], [150, -35]], [[-150, 50], [-95, 70], [-40, 50], [15, 75], [65, 55], [120, 80]]],
    targets: [{ t: 'dugout', x: -105, z: -38, sh: 1 }, { t: 'dugout', x: 40, z: -52, sh: 1 }, { t: 'mortar', x: 95, z: -22, sh: 1 }, { t: 'dugout', x: -40, z: 58, sh: 1 }, { t: 'crates', x: 70, z: 62 }],
    need: 5, ammo: 8, wind: [0.5, -0.4], wrecks: 7,
    villages: [{ x: 250, z: 230, n: 7, r: 50 }], roads: [[[-480, 200], [0, 180], [480, 220]]], lines: [[-480, -200, 480, -160]],
    battery: 100, time: 300,
    stars: r => r.used <= 6 ? 3 : r.used <= 7 ? 2 : 1,
    goal: 'Знищити 5 позицій в окопах · 8 скидів', hint3: () => '5 цілей за 6 скидів: 3 зірки'
  },
  {
    id: 524, n: 24, title: 'Полювання на РЕБ', place: 'Сутінки. Курахове',
    env: 'dusk', seed: 347, drone: 'fpv', mode: 'kamikaze', drones: 5,
    brief: 'Три станції РЕБ глушать усе на кілометр. Знищиш станцію, і її купол зникне. Тоді лети на «Град». Починай з найближчої!',
    pose: 'salute',
    start: { x: -420, z: -100, alt: 18 },
    targets: [{ t: 'rebst', x: -180, z: -60, reb: 120 }, { t: 'rebst', x: 30, z: 40, reb: 130 }, { t: 'rebst', x: 200, z: -40, reb: 120 }, { t: 'mlrs', x: 340, z: 20, main: 1 }],
    need: 4,
    villages: [{ x: -50, z: 220, n: 9, r: 55 }], lines: [[-480, 150, 480, 180]], roads: [[[-480, -250], [0, -220], [480, -260]]],
    battery: 100, time: 260,
    stars: r => r.drones <= 4 ? 3 : r.drones <= 5 ? 2 : 1,
    goal: 'Знищити 3 станції РЕБ і «Град» · 5 дронів', hint3: () => 'Усі цілі за 4 дрони: 3 зірки'
  },
  {
    id: 525, n: 25, title: 'Командний пункт', place: 'Фінал. Ніч над Мелітополем',
    env: 'night', seed: 359, drone: 'fpv', mode: 'kamikaze', thermal: true, drones: 5,
    brief: 'Найголовніша ціль тут ворожий командний пункт. Його прикривають «Панцир» і РЕБ, поруч танк. Ніч, тепловізор, п\'ять дронів. За Україну!',
    pose: 'salute',
    start: { x: -430, z: 220, alt: 16 },
    rivers: [{ path: [[-480, -40], [-200, 10], [0, -20], [200, 30], [480, -10]], w: 24 }],
    targets: [{ t: 'sam', x: 230, z: 140 }, { t: 'rebst', x: 120, z: 200, reb: 110 }, { t: 'hq', x: 300, z: 220, main: 1 }, { t: 'tank', x: 260, z: 270 }],
    need: 4,
    villages: [{ x: -60, z: 180, n: 10, r: 60 }], lines: [[-480, 90, 480, 120]], roads: [[[-480, 330], [0, 300], [480, 330]]],
    battery: 100, time: 300,
    stars: r => r.drones <= 4 ? 3 : r.drones <= 5 ? 2 : 1,
    goal: 'Знищити ЗРК, РЕБ, КП і танк · 5 дронів', hint3: () => 'Усе за 4 дрони: 3 зірки'
  },
  {
    id: 526, n: 26, title: 'Руїни', place: 'Зруйноване місто на Донеччині',
    env: 'overcast', seed: 401, drone: 'fpv', mode: 'kamikaze', drones: 5,
    brief: 'Окупанти сховали техніку серед руїн багатоповерхівок. Лети вулицями між будинками, заглядай у двори: танк на перехресті, БМП і міномет у дворах, склад БК. Обережно з панелями й арматурою!',
    pose: 'think',
    start: { x: -400, z: -10, alt: 22 },
    cities: [{ x: 150, z: 0, w: 300, h: 260, kind: 'city', ruin: 0.85 }],
    targets: [{ t: 'tank', x: 150, z: 0, main: 1 }, { t: 'bmp', x: 112, z: -32 }, { t: 'mortar', x: 188, z: 97, sh: 1 }, { t: 'crates', x: 262, z: -97 }, { t: 'gun', x: 38, z: 32 }],
    need: 4, roads: [[[-480, 0], [0, 0]]], lines: [[-480, -160, 0, -130]], forest: 0.6, craters: 120, wrecks: 6, hilly: 0.4,
    battery: 100, time: 300,
    stars: r => r.destroyed >= 5 && r.drones <= 5 ? 3 : r.drones <= 4 ? 2 : 1,
    goal: 'Знищити 4 з 5 цілей у місті · 5 дронів', hint3: () => 'Усі 5 цілей: 3 зірки'
  },
  {
    id: 527, n: 27, title: 'Село', place: 'Прифронтове село на Запоріжжі',
    env: 'autumn', seed: 433, drone: 'bomber', mode: 'drop',
    brief: 'Ворог закріпився в селі: бліндажі в садках, міномет за хатами, вантажівка з БК і БТР на вулиці. Зависай високо над руїнами й клади скиди точно, бо в хатах можуть бути цивільні речі, не трать боєприпаси!',
    pose: 'point',
    start: { x: -330, z: 220, alt: 70, yaw: -0.6 },
    cities: [{ x: 60, z: 40, w: 360, h: 170, kind: 'village', ruin: 0.75 }],
    targets: [{ t: 'dugout', x: -40, z: 85, sh: 1 }, { t: 'mortar', x: 120, z: -12, sh: 1 }, { t: 'truck', x: 30, z: 42 }, { t: 'btr', x: 180, z: 46, sh: 1 }, { t: 'crates', x: 210, z: 92 }],
    need: 4, ammo: 8, wind: [0.8, -0.4], wrecks: 3, craters: 90,
    lines: [[-480, -60, 480, -40]],
    battery: 100, time: 260,
    stars: r => r.used <= 5 ? 3 : r.used <= 7 ? 2 : 1,
    goal: 'Знищити 4 цілі в селі · 8 скидів', hint3: () => '4 цілі за 5 скидів: 3 зірки'
  },
  {
    id: 528, n: 28, title: 'Нічні вулиці', place: 'Окуповане місто вночі',
    env: 'night', seed: 457, drone: 'fpv', mode: 'kamikaze', thermal: true, drones: 5,
    brief: 'Вночі колона пробирається головною вулицею крізь місто. Підбий першу машину, і решта застрягне в заторі серед руїн. Тепловізор покаже гарячі двигуни. Між будинками тісно, тримай висоту!',
    pose: 'salute',
    start: { x: -420, z: 120, alt: 30 },
    cities: [{ x: 90, z: 0, w: 290, h: 230, kind: 'city', ruin: 0.7 }],
    convoy: { path: [[490, 1], [300, 1], [160, 1], [20, 1], [-120, 1], [-300, 40], [-480, 60]], types: ['tank', 'bmp', 'truck', 'mlrs', 'truck'], speed: 5.6, gap: 20, delay: 3 },
    need: 3, wrecks: 4, craters: 110, hilly: 0.4,
    battery: 100, time: 260,
    stars: r => r.destroyed >= 5 ? 3 : r.destroyed >= 4 ? 2 : 1,
    goal: 'Знищити 3 з 5 машин колони · 5 дронів', hint3: () => 'Уся колона: 3 зірки'
  },
  {
    id: 529, n: 29, title: 'Небо над містом', place: 'Нічна атака Шахедів',
    env: 'night', seed: 491, drone: 'fpv', mode: 'kamikaze', thermal: true, drones: 4,
    brief: 'Рій Шахедів іде на місто, з ними гелікоптер прикриття. Ти перехоплювач. Злітай над дахами, бери їх на таран, поки вони над руїнами передмістя. Жоден не має прорватися!',
    pose: 'salute',
    start: { x: -300, z: 0, alt: 45 },
    cities: [{ x: -260, z: 10, w: 230, h: 200, kind: 'city', ruin: 0.45 }, { x: 180, z: -150, w: 260, h: 120, kind: 'village', ruin: 0.6 }],
    flyers: { speed: 16, list: [
      { path: [[470, -150, 75], [150, -80, 65], [-430, 0, 60]], delay: 0 },
      { path: [[470, 140, 85], [120, 60, 70], [-430, 30, 60]], delay: 9 },
      { path: [[470, 10, 60], [140, 0, 55], [-430, -20, 55]], delay: 18 },
      { path: [[470, -60, 70], [100, -30, 65], [-430, 10, 58]], delay: 27 } ] },
    need: 4, wrecks: 2,
    battery: 100, time: 200,
    stars: r => r.drones <= 4 && r.time < 110 ? 3 : r.time < 150 ? 2 : 1,
    goal: 'Збити 4 Шахеди · 4 дрони', hint3: () => 'Усі за 4 дрони швидше 1:50: 3 зірки'
  },
  {
    id: 630, n: 30, title: 'Останній заряд', tag: 'БАТАРЕЯ', place: 'Світанок під Оріховом',
    env: 'dawn', seed: 521, drone: 'fpv', mode: 'kamikaze', drones: 3, battery: 30,
    brief: 'Зарядна станція під обстрілом, батареї заряджені лише на третину. «Град» і вантажівка з БК за пів кілометра. Бережи заряд: буст їсть батарею вдвічі швидше. Сяде батарея, і дрон впаде.',
    pose: 'think',
    start: { x: -420, z: 180, alt: 22 },
    targets: [{ t: 'mlrs', x: 170, z: -60, main: 1 }, { t: 'truck', x: 220, z: 40 }, { t: 'gun', x: 130, z: -160 }],
    need: 2, roads: [[[-480, 200], [0, 60], [480, -40]]], lines: [[-480, -100, 480, -60]], craters: 120,
    time: 220,
    tasks: [{ t: 'bat', v: 8, txt: 'Фініш із зарядом ≥ 8%' }, { t: 'drones', v: 2, txt: 'Не більше 2 дронів' }],
    goal: 'Знищити 2 цілі · заряд 30% · 3 дрони', hint3: () => '☆ Фініш із зарядом ≥ 8%  ☆ Не більше 2 дронів. Кожне завдання +1 зірка', stars: () => 1
  },
  {
    id: 631, n: 31, title: 'Бліц', tag: 'НА ЧАС', place: 'Поля під Великою Новосілкою',
    env: 'summer', seed: 547, drone: 'fpv', mode: 'kamikaze', drones: 4, battery: 100, canopy: 0,
    brief: 'Ворог розгортає техніку просто зараз і за дві хвилини піде в лісосмугу. Три цілі, чотири дрони, і жодної зайвої секунди. Злітай одразу!',
    pose: 'salute',
    start: { x: -400, z: 0, alt: 22 },
    targets: [{ t: 'tank', x: 60, z: 30 }, { t: 'bmp', x: 90, z: -20 }, { t: 'btr', x: 40, z: -60 }, { t: 'truck', x: 120, z: 60 }],
    need: 3, roads: [[[-480, 0], [480, 10]]], craters: 90,
    time: 110,
    tasks: [{ t: 'time', s: 75, txt: 'Швидше за 1:15' }, { t: 'drones', v: 3, txt: 'Кожен дрон у ціль (3 дрони)' }],
    goal: 'Знищити 3 з 4 цілей за 1:50 · 4 дрони', hint3: () => '☆ Швидше за 1:15  ☆ Кожен дрон у ціль. Кожне завдання +1 зірка', stars: () => 1
  },
  {
    id: 632, n: 32, title: 'Командир', tag: 'КОМАНДИР', place: 'Траса на Донецьк',
    env: 'autumn', seed: 563, drone: 'fpv', mode: 'kamikaze', drones: 3, battery: 100, canopy: 0,
    brief: 'Розвідка засікла «Тигр» командира батальйону. Він їде в середині колони, попереду й позаду БТР і БМП, що стріляють по дронах. Потрібен лише «Тигр». Влучиш в іншу машину, і дрон витрачено даремно.',
    pose: 'point',
    start: { x: -380, z: -220, alt: 25 },
    convoy: { path: [[480, 160], [250, 120], [80, 40], [-60, -40], [-200, -60], [-480, -80]], types: ['btr', 'truck', 'tigr', 'bmp', 'truck'], speed: 6, gap: 22, delay: 2, main: 2 },
    need: 1, mainOnly: true, lines: [[-480, 120, 480, 220]], craters: 80,
    time: 200,
    tasks: [{ t: 'first', type: 'tigr', txt: 'Першим знищити саме «Тигр»' }, { t: 'drones', v: 1, txt: 'Одним дроном' }],
    goal: 'Знищити «Тигр» командира в колоні · 3 дрони', hint3: () => '☆ Першим «Тигр»  ☆ Одним дроном. Кожне завдання +1 зірка', stars: () => 1
  },
  {
    id: 633, n: 33, title: 'Коридор', tag: 'КОРИДОР', place: 'Сутінки. Лісосмуги під Сіверськом',
    env: 'dusk', seed: 587, drone: 'fpv', mode: 'kamikaze', drones: 4, battery: 100,
    brief: 'Над полями потужний РЕБ, високо не пролетиш. Єдиний шлях низько: лісовими просіками й під протидроновою сіткою над дорогою. Гаубиця й «Град» сховані під маскувальними навісами. Залітай під них збоку або бий по сітці.',
    pose: 'think',
    start: { x: -430, z: 0, alt: 10 },
    forests: [[-260, 0, 100], [-40, 30, 80]],
    trails: [[[-430, 0], [-340, 0], [-260, 8], [-180, 0], [-150, 0]], [[-110, 14], [-40, 30], [30, 30], [80, 20]]],
    netList: [[[-160, 2], [-110, 14]]],
    gates: [{ x: -260, z: 8, y: 3.5, r: 3 }, { net: 0 }, { x: -40, z: 30, y: 3.5, r: 3 }],
    reb: [[-80, 20, 230], [230, 0, 170]],
    targets: [{ t: 'gun', x: 230, z: 30, main: 1 }, { t: 'mlrs', x: 260, z: -50 }],
    canopyAll: true, need: 2, roads: [[[-480, -40], [-160, 2], [-110, 14], [480, 60]]], craters: 70,
    time: 260,
    tasks: [{ t: 'gates', txt: 'Пройти коридор (усі ворота)' }, { t: 'jewel', n: 1, txt: 'Удар під сітку' }],
    goal: 'Знищити гаубицю й «Град» під навісами · 4 дрони', hint3: () => '☆ Пройти коридор (усі ворота)  ☆ Удар під сітку. Кожне завдання +1 зірка', stars: () => 1
  },
  {
    id: 634, n: 34, title: 'Під сітками', tag: 'НАВІСИ', place: 'Засніжені позиції під Кремінною',
    env: 'winter', seed: 601, drone: 'fpv', mode: 'kamikaze', drones: 5, battery: 100,
    brief: 'Уся техніка на цій позиції стоїть під маскувальними навісами. Відкрита сторона кожного дивиться в наш бік. Знайди її й залітай під сітку. Або бий по сітці, поки не зірвеш.',
    pose: 'point',
    start: { x: -400, z: 60, alt: 20 },
    targets: [{ t: 'gun', x: 80, z: 40 }, { t: 'tank', x: 140, z: -40 }, { t: 'mlrs', x: 40, z: -110 }, { t: 'msta', x: 190, z: 90 }],
    canopyAll: true, need: 3, craters: 100,
    time: 300,
    tasks: [{ t: 'jewel', n: 2, txt: '2 удари під сітку' }, { t: 'drones', v: 4, txt: 'Не більше 4 дронів' }],
    goal: 'Знищити 3 з 4 цілей під навісами · 5 дронів', hint3: () => '☆ 2 удари під сітку  ☆ Не більше 4 дронів. Кожне завдання +1 зірка', stars: () => 1
  },
  {
    id: 635, n: 35, title: 'Повернення', tag: 'RTH', place: 'Позиції під Бахмутом',
    env: 'overcast', seed: 619, drone: 'bomber', mode: 'drop', ammo: 3, kits: 2, battery: 70,
    brief: 'Шість ворожих позицій, а на «Мавіку» всього три скиди. Відпрацюй як справжній екіпаж: скинув, тисни H або 🏠, дрон сам повернеться, сяде, поміняє батарею й підвісить нові скиди. Два запасні комплекти.',
    pose: 'think',
    start: { x: -340, z: 200, alt: 60, yaw: -0.6 },
    targets: [{ t: 'dugout', x: -60, z: 60, sh: 1 }, { t: 'mortar', x: 20, z: -20, sh: 1 }, { t: 'crates', x: 80, z: 70 }, { t: 'truck', x: 140, z: -50 }, { t: 'btr', x: 40, z: 130, sh: 1 }, { t: 'dugout', x: 170, z: 40, sh: 1 }],
    need: 6, wind: [0.6, -0.3], lines: [[-480, -140, 480, -100]], craters: 110,
    time: 420,
    tasks: [{ t: 'ammo', v: 7, txt: 'Не більше 7 скидів' }, { t: 'time', s: 260, txt: 'Швидше за 4:20' }],
    goal: 'Знищити 6 позицій · 3 скиди + 2 запасні комплекти', hint3: () => '☆ Не більше 7 скидів  ☆ Швидше за 4:20. Кожне завдання +1 зірка', stars: () => 1
  }
];
window.mm = mm;

window.makeHunt = seed => {
  let a = seed >>> 0; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = arr => arr[Math.floor(r() * arr.length)], rr = (x, y) => x + r() * (y - x);
  const BIOMES = {
    steppe: { name: 'Степ', hilly: 0.45, forest: 0.3, fieldsN: 32, craters: 90 },
    forest: { name: 'Лісовий масив', hilly: 1.0, forest: 2.1, fieldsN: 5, craters: 50 },
    valley: { name: 'Долина річки', hilly: 1.55, forest: 1.0, fieldsN: 14, craters: 60, river: 1 },
    town: { name: 'Передмістя', hilly: 0.6, forest: 0.6, fieldsN: 12, craters: 120, town: 1 },
    front: { name: 'Лінія фронту', hilly: 0.85, forest: 0.6, fieldsN: 10, craters: 220, front: 1, wrecks: 12 },
    hills: { name: 'Пагорби', hilly: 2.0, forest: 1.1, fieldsN: 10, craters: 60 }
  };
  const bk = pick(Object.keys(BIOMES)), B = BIOMES[bk];
  const env = pick(['summer', 'summer', 'autumn', 'dawn', 'overcast', 'dusk', 'night', 'winter']);
  const weather = env === 'winter' ? pick(['snow', 'snow', 'clear', 'fog']) : env === 'night' ? pick(['clear', 'clear', 'fog']) : pick(['clear', 'clear', 'clear', 'rain', 'fog', env === 'overcast' ? 'rain' : 'clear']);
  const ENVN = { summer: 'літній день', autumn: 'осінь', dawn: 'світанок', overcast: 'хмарно', dusk: 'сутінки', night: 'ніч', winter: 'зима' };
  const WXN = { clear: '', rain: 'дощ', fog: 'туман', snow: 'снігопад' };
  const start = { x: -400 + r() * 40, z: rr(-250, 250), alt: 25 };
  const zig = (x0, z0, x1, z1, n, amp) => { const pts = []; for (let i = 0; i <= n; i++) { const k = i / n; pts.push([x0 + (x1 - x0) * k + (i && i < n ? rr(-amp, amp) : 0), z0 + (z1 - z0) * k + (i && i < n ? rr(-amp, amp) : 0)]); } return pts; };
  const roads = [zig(-480, rr(-300, 300), 480, rr(-300, 300), 5, 60)];
  if (r() < 0.8) roads.push(zig(rr(-300, 300), -480, rr(-300, 300), 480, 5, 60));
  const m = {
    id: 530, n: 30, hunt: true, title: 'Полювання', env, weather, seed: Math.floor(r() * 9999) + 1, drone: 'fpv', mode: 'kamikaze', thermal: env === 'night', drones: 5,
    hilly: B.hilly, forest: B.forest, fieldsN: B.fieldsN, craters: B.craters, wrecks: B.wrecks != null ? B.wrecks : 6,
    place: B.name + ' · ' + ENVN[env] + (WXN[weather] ? ' · ' + WXN[weather] : ''),
    brief: 'Нескінченне полювання! Сьогодні: ' + B.name.toLowerCase() + ', ' + ENVN[env] + (WXN[weather] ? ', ' + WXN[weather] : '') + '. 5 дронів і 5 хвилин. За кожну ціль очки, а швидкі серії дають комбо до ×3. Стеж за розвідкою: колони, Шахеди, гелікоптери і ★ цінні цілі з бонусом ×2.5!',
    pose: 'salute', start, need: 0, roads, battery: 100, time: 300,
    villages: [], lines: [[-480, rr(-400, 400), 480, rr(-400, 400)]],
    stars: res => res.points >= 5000 ? 3 : res.points >= 2500 ? 2 : 1,
    goal: 'Набрати максимум очок · 5 дронів · 5 хвилин', hint3: () => '5000 очок: 3 зірки, 2500: 2 зірки'
  };
  if (B.town) { m.cities = [{ x: rr(0, 200), z: rr(-150, 150), w: rr(200, 280), h: rr(180, 240), kind: 'city', ruin: rr(0.5, 0.9) }]; m.villages.push({ x: rr(-100, 200), z: rr(-150, 150), n: 22, r: 110 }, { x: rr(-200, 300), z: rr(-350, 350), n: 12, r: 70 }); roads.push(zig(-480, m.villages[0].z, 480, m.villages[0].z + rr(-40, 40), 4, 20)); }
  else if (B.front || r() < 0.4) { m.cities = [{ x: rr(-100, 300), z: rr(-300, 300), w: rr(220, 340), h: rr(120, 180), kind: 'village', ruin: rr(0.5, 0.9) }]; }
  if (!B.town) { m.villages.push({ x: rr(-250, 300), z: rr(-300, 300), n: 8, r: 50 }); if (r() < 0.6) m.villages.push({ x: rr(-250, 300), z: rr(-300, 300), n: 6, r: 40 }); }
  if (B.river) { const zc = rr(-80, 80); m.rivers = [{ path: zig(-480, zc, 480, zc + rr(-80, 80), 6, 50), w: 26 }]; }
  if (B.front) { const xc = rr(0, 150); m.trenches = [zig(xc, -400, xc + 30, 400, 8, 25), zig(xc + 70, -400, xc + 90, 400, 8, 25)]; }
  if (r() < 0.55) { m.reb = []; const n = 1 + Math.floor(r() * 2); for (let i = 0; i < n; i++) m.reb.push([rr(-100, 350), rr(-300, 300), rr(80, 110)]); }
  const types = ['tank', 'bmp', 'btr', 'truck', 'tigr', 'mlrs', 'gun'];
  m.targets = [];
  let guard = 0;
  while (m.targets.length < 6 && guard++ < 300) {
    const x = rr(-250, 430), z = rr(-420, 420);
    if (Math.hypot(x - start.x, z - start.z) < 220) continue;
    if (m.targets.some(t => Math.hypot(t.x - x, t.z - z) < 50)) continue;
    m.targets.push({ t: types[m.targets.length % types.length], x, z });
  }
  return m;
};

window.DIFFS = [{ k: 0, name: 'Легко', off: 30 }, { k: 1, name: 'Нормально', off: 0 }, { k: 2, name: 'Складно', off: 60 }];
window.levelId = (m, diff) => m.drill ? [954, 970, 940][diff == null ? 2 : diff] + m.n : m.daily ? 990 + diff : m.train ? 900 + m.n : (m.n >= 30 && !m.hunt) ? [700, 600, 800][diff] + m.n : 500 + window.DIFFS[diff].off + m.n;

})();
