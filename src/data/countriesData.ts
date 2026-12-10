import type { CountryMeta } from '../types';

type RawCountryTuple = [
  isoNumeric: string,
  name: string,
  region: CountryMeta['region'],
  tier: CountryMeta['tier'],
  isMicrostate: boolean,
  capital: string,
  capitalLon: number,
  capitalLat: number,
  nerdClues: string[]
];

const RAW_COUNTRIES: RawCountryTuple[] = [
  // ===================== EUROPE (44 sovereign states) =====================
  ['008', 'Albania', 'Europe', 2, false, 'Tirana', 19.8187, 41.3275, [
    'Capital: Tirana',
    'Adriatic and Ionian Sea nation whose name in its own language is Shqipëria ("Land of the Eagles")',
    'Shares Lake Ohrid with North Macedonia and Lake Skadar with Montenegro',
  ]],
  ['020', 'Andorra', 'Europe', 3, true, 'Andorra la Vella', 1.5218, 42.5063, [
    'Capital: Andorra la Vella (highest capital city in Europe)',
    'Pyrenean co-principality wedged between France and Spain',
    'Head of state is shared between the Bishop of Urgell and the President of France',
  ]],
  ['040', 'Austria', 'Europe', 1, false, 'Vienna', 16.3738, 48.2082, [
    'Capital: Vienna',
    'Landlocked Alpine republic crossed by the Danube River, bordering eight countries',
    'Home to the Grossglockner peak and the historic Tyrol region',
  ]],
  ['112', 'Belarus', 'Europe', 2, false, 'Minsk', 27.5615, 53.9045, [
    'Capital: Minsk',
    'Landlocked Eastern European nation between Poland, Ukraine, and Russia',
    'Contains the vast Pripyat Marshes and shares Białowieża Forest with Poland',
  ]],
  ['056', 'Belgium', 'Europe', 1, false, 'Brussels', 4.3517, 50.8503, [
    'Capital: Brussels',
    'Low Countries kingdom divided between Dutch-speaking Flanders and French-speaking Wallonia',
    'Borders the North Sea, France, Germany, Luxembourg, and the Netherlands',
  ]],
  ['070', 'Bosnia and Herzegovina', 'Europe', 2, false, 'Sarajevo', 18.4131, 43.8563, [
    'Capital: Sarajevo',
    'Balkan nation with only ~20 km of Adriatic coastline at the town of Neum',
    'Named after the Bosna River and the historic southern region of Herzegovina',
  ]],
  ['100', 'Bulgaria', 'Europe', 2, false, 'Sofia', 23.3219, 42.6977, [
    'Capital: Sofia',
    'Black Sea Balkan nation separated from Romania largely by the Danube River',
    'Crossed east-to-west by the Balkan Mountains and home to Mount Musala',
  ]],
  ['191', 'Croatia', 'Europe', 2, false, 'Zagreb', 15.9819, 45.815, [
    'Capital: Zagreb',
    'Crescent-shaped nation famous for the Dalmatian Coast and over 1,000 Adriatic islands',
    'Home to Plitvice Lakes and the walled city of Dubrovnik',
  ]],
  ['203', 'Czechia', 'Europe', 1, false, 'Prague', 14.4378, 50.0755, [
    'Capital: Prague',
    'Landlocked Central European republic formed by Bohemia, Moravia, and Czech Silesia',
    'Crossed by the Vltava River and bordered by Germany, Poland, Slovakia, and Austria',
  ]],
  ['208', 'Denmark', 'Europe', 1, false, 'Copenhagen', 12.5683, 55.6761, [
    'Capital: Copenhagen',
    'Nordic kingdom spanning the Jutland Peninsula and over 400 islands including Zealand',
    'Guards the Øresund and Kattegat straits connecting the Baltic and North Seas',
  ]],
  ['233', 'Estonia', 'Europe', 2, false, 'Tallinn', 24.7536, 59.437, [
    'Capital: Tallinn',
    'Northernmost of the three Baltic states, just across the Gulf of Finland from Helsinki',
    'Shares Lake Peipus on its eastern border with Russia',
  ]],
  ['246', 'Finland', 'Europe', 1, false, 'Helsinki', 24.9384, 60.1699, [
    'Capital: Helsinki',
    'Nordic "Land of a Thousand Lakes" bordering Sweden, Norway, and Russia',
    'Spans the Gulf of Bothnia coast and Arctic Lapland',
  ]],
  ['250', 'France', 'Europe', 1, false, 'Paris', 2.3522, 48.8566, [
    'Capital: Paris',
    'Hexagon-shaped Western European republic bordering both the Atlantic and Mediterranean',
    'Home to Mont Blanc, the Loire Valley, and the Rhône and Seine rivers',
  ]],
  ['276', 'Germany', 'Europe', 1, false, 'Berlin', 13.405, 52.52, [
    'Capital: Berlin',
    'Central European powerhouse bordering nine countries from Denmark to Switzerland',
    'Drained by the Rhine, Elbe, and upper Danube rivers',
  ]],
  ['300', 'Greece', 'Europe', 1, false, 'Athens', 23.7275, 37.9838, [
    'Capital: Athens',
    'Southernmost Balkan peninsula surrounded by the Aegean, Ionian, and Mediterranean Seas',
    'Home to Mount Olympus, the Peloponnese, and Crete',
  ]],
  ['348', 'Hungary', 'Europe', 2, false, 'Budapest', 19.0402, 47.4979, [
    'Capital: Budapest',
    'Landlocked nation occupying the Carpathian Basin and home to Lake Balaton',
    'Bisected north-to-south by the Danube and Tisza rivers',
  ]],
  ['352', 'Iceland', 'Europe', 1, false, 'Reykjavik', -21.9426, 64.1466, [
    'Capital: Reykjavik (world\'s northernmost sovereign capital)',
    'North Atlantic volcanic island straddling the Mid-Atlantic Ridge just south of the Arctic Circle',
    'Contains Vatnajökull, Europe\'s largest glacier by volume',
  ]],
  ['372', 'Ireland', 'Europe', 1, false, 'Dublin', -6.2603, 53.3498, [
    'Capital: Dublin',
    'Atlantic island republic known as the Emerald Isle, drained by the River Shannon',
    'Shares its sole land border with Northern Ireland (United Kingdom)',
  ]],
  ['380', 'Italy', 'Europe', 1, false, 'Rome', 12.4964, 41.9028, [
    'Capital: Rome',
    'Boot-shaped Mediterranean peninsula encompassing Sicily, Sardinia, and the Po Valley',
    'Completely surrounds two independent microstates: San Marino and Vatican City',
  ]],
  ['428', 'Latvia', 'Europe', 2, false, 'Riga', 24.1052, 56.9496, [
    'Capital: Riga',
    'Middle Baltic state curving around the Gulf of Riga on the Baltic Sea',
    'Bisected by the Daugava River between Estonia and Lithuania',
  ]],
  ['438', 'Liechtenstein', 'Europe', 3, true, 'Vaduz', 9.5209, 47.141, [
    'Capital: Vaduz',
    'Doubly landlocked Alpine microstate wedged between Switzerland and Austria',
    'Rhine River forms its entire western border',
  ]],
  ['440', 'Lithuania', 'Europe', 2, false, 'Vilnius', 25.2797, 54.6872, [
    'Capital: Vilnius',
    'Southernmost Baltic state, bordering Poland, Belarus, Latvia, and Russia\'s Kaliningrad exclave',
    'Home to the Curonian Spit along the Baltic coast',
  ]],
  ['442', 'Luxembourg', 'Europe', 3, true, 'Luxembourg City', 6.1319, 49.6116, [
    'Capital: Luxembourg City',
    'World\'s only remaining sovereign Grand Duchy, tucked between Belgium, France, and Germany',
    'Moselle River defines its southeastern border',
  ]],
  ['470', 'Malta', 'Europe', 3, true, 'Valletta', 14.5146, 35.8989, [
    'Capital: Valletta',
    'Central Mediterranean archipelago situated 80 km south of Sicily',
    'Consists primarily of three inhabited islands: Malta, Gozo, and Comino',
  ]],
  ['498', 'Moldova', 'Europe', 2, false, 'Chișinău', 28.8638, 47.0105, [
    'Capital: Chișinău',
    'Landlocked Eastern European republic wedged between the Prut and Dniester rivers',
    'Bordered solely by Romania to the west and Ukraine to the east',
  ]],
  ['492', 'Monaco', 'Europe', 3, true, 'Monaco', 7.4246, 43.7384, [
    'Capital: Monaco (city-state)',
    'Second-smallest sovereign state in the world, perched on the French Riviera',
    'Famous for Monte Carlo and surrounded on three land sides by France',
  ]],
  ['499', 'Montenegro', 'Europe', 2, false, 'Podgorica', 19.2594, 42.4304, [
    'Capital: Podgorica',
    'Adriatic Balkan nation whose name translates to "Black Mountain"',
    'Home to the fjord-like Bay of Kotor and the Tara River Canyon',
  ]],
  ['528', 'Netherlands', 'Europe', 1, false, 'Amsterdam', 4.9041, 52.3676, [
    'Capital: Amsterdam (seat of government: The Hague)',
    'Low-lying North Sea nation where roughly a quarter of the land sits below sea level',
    'Sits at the delta of the Rhine, Meuse, and Scheldt rivers',
  ]],
  ['807', 'North Macedonia', 'Europe', 2, false, 'Skopje', 21.4254, 41.9981, [
    'Capital: Skopje',
    'Landlocked Balkan republic bisected by the Vardar River north of Greece',
    'Shares ancient Lake Ohrid on its southwestern border with Albania',
  ]],
  ['578', 'Norway', 'Europe', 1, false, 'Oslo', 10.7522, 59.9139, [
    'Capital: Oslo',
    'Scandinavian nation renowned for deep glacial fjords and the North Cape',
    'Occupies the western flank of the Scandinavian Peninsula and Svalbard',
  ]],
  ['616', 'Poland', 'Europe', 1, false, 'Warsaw', 21.0122, 52.2297, [
    'Capital: Warsaw',
    'Central European nation stretching from the Baltic Sea to the Tatra Mountains',
    'Crossed by the Vistula River and bordered on the west by the Oder-Neisse line',
  ]],
  ['620', 'Portugal', 'Europe', 1, false, 'Lisbon', -9.1393, 38.7223, [
    'Capital: Lisbon',
    'Westernmost country of mainland Europe, occupying the Atlantic rim of Iberia',
    'Includes the Atlantic archipelagos of the Azores and Madeira',
  ]],
  ['642', 'Romania', 'Europe', 2, false, 'Bucharest', 26.1025, 44.4268, [
    'Capital: Bucharest',
    'Southeastern European nation wrapped around the arc of the Carpathian Mountains',
    'Contains Transylvania and the vast Danube Delta on the Black Sea',
  ]],
  ['643', 'Russia', 'Europe', 1, false, 'Moscow', 37.6173, 55.7558, [
    'Capital: Moscow',
    'World\'s largest country by land area, spanning 11 time zones across Eurasia',
    'Home to Lake Baikal, the Volga River, and the Ural Mountains',
  ]],
  ['674', 'San Marino', 'Europe', 3, true, 'San Marino', 12.4578, 43.9424, [
    'Capital: City of San Marino',
    'Landlocked Apennine microstate perched atop Mount Titano, completely surrounded by Italy',
    'Claims to be the world\'s oldest surviving republic (founded 301 CE)',
  ]],
  ['688', 'Serbia', 'Europe', 2, false, 'Belgrade', 20.4489, 44.7866, [
    'Capital: Belgrade',
    'Landlocked Balkan republic where the Sava River meets the Danube',
    'Borders eight neighbors from Hungary in the north to North Macedonia in the south',
  ]],
  ['703', 'Slovakia', 'Europe', 2, false, 'Bratislava', 17.1077, 48.1486, [
    'Capital: Bratislava (the only capital bordering two other countries directly)',
    'Landlocked Carpathian republic containing the High Tatras mountain range',
    'Separated peacefully from Czechia in the 1993 Velvet Divorce',
  ]],
  ['705', 'Slovenia', 'Europe', 2, false, 'Ljubljana', 14.5058, 46.0569, [
    'Capital: Ljubljana',
    'Alpine-to-Adriatic nation home to Lake Bled and Mount Triglav',
    'Wedged between Italy, Austria, Hungary, and Croatia',
  ]],
  ['724', 'Spain', 'Europe', 1, false, 'Madrid', -3.7038, 40.4168, [
    'Capital: Madrid',
    'Occupies most of the Iberian Peninsula, separated from France by the Pyrenees',
    'Controls the Balearic Islands, the Canary Islands, and Ceuta & Melilla',
  ]],
  ['752', 'Sweden', 'Europe', 1, false, 'Stockholm', 18.0686, 59.3293, [
    'Capital: Stockholm',
    'Largest Nordic country by area, stretching along the Gulf of Bothnia',
    'Home to Gotland island and Europe\'s largest lake outside Russia, Lake Vänern',
  ]],
  ['756', 'Switzerland', 'Europe', 1, false, 'Bern', 7.4474, 46.948, [
    'Capital: Bern (de facto)',
    'Landlocked Alpine confederation with four official languages',
    'Source of both the Rhine and Rhône rivers, home to the Matterhorn',
  ]],
  ['804', 'Ukraine', 'Europe', 1, false, 'Kyiv', 30.5234, 50.4501, [
    'Capital: Kyiv',
    'Largest country located wholly within Europe, bisected by the Dnieper River',
    'Borders the Black Sea and Sea of Azov, famous for its fertile black-soil steppe',
  ]],
  ['826', 'United Kingdom', 'Europe', 1, false, 'London', -0.1276, 51.5072, [
    'Capital: London',
    'North Atlantic island kingdom comprising Great Britain and Northern Ireland',
    'Separated from continental Europe by the English Channel and Strait of Dover',
  ]],
  ['336', 'Vatican City', 'Europe', 3, true, 'Vatican City', 12.4534, 41.9029, [
    'Capital: Vatican City',
    'World\'s smallest sovereign state by both area (0.49 km²) and population',
    'Enclaved entirely inside Rome on the west bank of the Tiber River',
  ]],

  // ===================== ASIA (49 sovereign states) =====================
  ['004', 'Afghanistan', 'Asia', 2, false, 'Kabul', 69.2075, 34.5553, [
    'Capital: Kabul',
    'Landlocked mountainous nation dominated by the Hindu Kush range',
    'Features the narrow Wakhan Corridor extending eastward to touch China',
  ]],
  ['051', 'Armenia', 'Asia', 2, false, 'Yerevan', 44.5152, 40.1872, [
    'Capital: Yerevan',
    'Landlocked South Caucasus republic home to high-altitude Lake Sevan',
    'Bordered by Georgia, Azerbaijan, Iran, and Turkey (in sight of Mount Ararat)',
  ]],
  ['031', 'Azerbaijan', 'Asia', 2, false, 'Baku', 49.8671, 40.4093, [
    'Capital: Baku (world\'s lowest-lying national capital at -28m)',
    'Caspian Sea nation known as the "Land of Fire" with an exclave in Nakhchivan',
    'Straddles the eastern Caucasus Mountains between Russia and Iran',
  ]],
  ['048', 'Bahrain', 'Asia', 3, true, 'Manama', 50.586, 26.2285, [
    'Capital: Manama',
    'Persian Gulf island archipelago connected to Saudi Arabia by the King Fahd Causeway',
    'Smallest nation in the Middle East by land area',
  ]],
  ['050', 'Bangladesh', 'Asia', 2, false, 'Dhaka', 90.4125, 23.8103, [
    'Capital: Dhaka',
    'Low-lying South Asian nation occupying the Ganges-Brahmaputra Delta',
    'Home to the Sundarbans, the world\'s largest mangrove forest, on the Bay of Bengal',
  ]],
  ['064', 'Bhutan', 'Asia', 2, false, 'Thimphu', 89.6393, 27.4728, [
    'Capital: Thimphu',
    'Landlocked Himalayan kingdom known locally as Druk Yul ("Land of the Thunder Dragon")',
    'Wedged between China (Tibet) and India, famed for Gross National Happiness',
  ]],
  ['096', 'Brunei', 'Asia', 3, true, 'Bandar Seri Begawan', 114.9401, 4.9031, [
    'Capital: Bandar Seri Begawan',
    'Oil-rich sultanate split into two enclaves on the northern coast of Borneo',
    'Surrounded on land completely by the Malaysian state of Sarawak',
  ]],
  ['116', 'Cambodia', 'Asia', 2, false, 'Phnom Penh', 104.9282, 11.5564, [
    'Capital: Phnom Penh',
    'Southeast Asian kingdom home to Angkor Wat and Southeast Asia\'s largest lake, Tonlé Sap',
    'Crossed by the lower Mekong River between Thailand, Laos, and Vietnam',
  ]],
  ['156', 'China', 'Asia', 1, false, 'Beijing', 116.4074, 39.9042, [
    'Capital: Beijing',
    'East Asian giant drained by the Yangtze and Yellow Rivers, bordering 14 nations',
    'Encompasses the Tibetan Plateau, Taklamakan Desert, and Gobi steppe',
  ]],
  ['196', 'Cyprus', 'Asia', 2, false, 'Nicosia', 33.3823, 35.1856, [
    'Capital: Nicosia (world\'s last divided capital)',
    'Eastern Mediterranean island nation lying south of Turkey and west of Syria',
    'Home to the Troodos Mountains and Mount Olympus (1,952 m)',
  ]],
  ['268', 'Georgia', 'Asia', 2, false, 'Tbilisi', 44.8271, 41.7151, [
    'Capital: Tbilisi',
    'Black Sea and Caucasus republic sitting along the crest of the Greater Caucasus',
    'Bordered by Russia, Azerbaijan, Armenia, and Turkey',
  ]],
  ['356', 'India', 'Asia', 1, false, 'New Delhi', 77.209, 28.6139, [
    'Capital: New Delhi',
    'Subcontinental peninsula flanked by the Arabian Sea, Bay of Bengal, and the Himalayas',
    'Contains the Deccan Plateau, Thar Desert, and the Ganges basin',
  ]],
  ['360', 'Indonesia', 'Asia', 1, false, 'Jakarta', 106.8456, -6.2088, [
    'Capital: Jakarta',
    'World\'s largest archipelago nation, spanning over 17,000 islands across the equator',
    'Includes Sumatra, Java, Sulawesi, and parts of Borneo and New Guinea',
  ]],
  ['364', 'Iran', 'Asia', 1, false, 'Tehran', 51.389, 35.6892, [
    'Capital: Tehran',
    'Mountainous West Asian nation stretching from the Caspian Sea to the Strait of Hormuz',
    'Framed by the Zagros and Alborz mountains around the central Persian Plateau',
  ]],
  ['368', 'Iraq', 'Asia', 2, false, 'Baghdad', 44.3661, 33.3152, [
    'Capital: Baghdad',
    'Historical Mesopotamia, defined by the twin valleys of the Tigris and Euphrates rivers',
    'Meets the Persian Gulf at the narrow Shatt al-Arab waterway',
  ]],
  ['376', 'Israel', 'Asia', 2, false, 'Jerusalem', 35.2137, 31.7683, [
    'Capital: Jerusalem',
    'Eastern Mediterranean nation bordering the Dead Sea and the Gulf of Aqaba at Eilat',
    'Includes the Negev Desert and the Sea of Galilee',
  ]],
  ['392', 'Japan', 'Asia', 1, false, 'Tokyo', 139.6917, 35.6762, [
    'Capital: Tokyo',
    'Pacific Ring of Fire archipelago centered on Hokkaido, Honshu, Shikoku, and Kyushu',
    'Home to Mount Fuji and separated from Korea by the Korea Strait',
  ]],
  ['400', 'Jordan', 'Asia', 2, false, 'Amman', 35.9106, 31.9539, [
    'Capital: Amman',
    'Levant kingdom home to ancient Petra and the desert valley of Wadi Rum',
    'Borders the Dead Sea and touches the Red Sea only at the port of Aqaba',
  ]],
  ['398', 'Kazakhstan', 'Asia', 1, false, 'Astana', 71.4491, 51.1694, [
    'Capital: Astana',
    'World\'s largest landlocked country, spanning Central Asia and Eastern Europe',
    'Borders the northeast Caspian Sea and contains the northern Aral Sea',
  ]],
  ['414', 'Kuwait', 'Asia', 2, false, 'Kuwait City', 47.9774, 29.3759, [
    'Capital: Kuwait City',
    'Small oil-rich emirate tucked at the northwestern corner of the Persian Gulf',
    'Bordered solely by Iraq to the north and Saudi Arabia to the south',
  ]],
  ['417', 'Kyrgyzstan', 'Asia', 2, false, 'Bishkek', 74.5698, 42.8746, [
    'Capital: Bishkek',
    'Landlocked Tian Shan mountain nation containing Issyk-Kul, the world\'s second-largest alpine lake',
    'Borders Kazakhstan, China, Tajikistan, and Uzbekistan',
  ]],
  ['418', 'Laos', 'Asia', 2, false, 'Vientiane', 102.6331, 17.9757, [
    'Capital: Vientiane',
    'Southeast Asia\'s only landlocked country, following the winding course of the Mekong River',
    'Wedged between Vietnam, Cambodia, Thailand, Myanmar, and China',
  ]],
  ['422', 'Lebanon', 'Asia', 2, false, 'Beirut', 35.5018, 33.8938, [
    'Capital: Beirut',
    'Compact Levantine republic on the eastern Mediterranean known for its cedar forests',
    'Bordered on land only by Syria and Israel, bisected by the Beqaa Valley',
  ]],
  ['458', 'Malaysia', 'Asia', 1, false, 'Kuala Lumpur', 101.6869, 3.139, [
    'Capital: Kuala Lumpur',
    'Split across the South China Sea between the Malay Peninsula and northern Borneo',
    'Home to Mount Kinabalu and the Strait of Malacca coastline',
  ]],
  ['462', 'Maldives', 'Asia', 3, true, 'Malé', 73.5093, 4.1755, [
    'Capital: Malé',
    'Indian Ocean chain of 26 coral atolls southwest of Sri Lanka and India',
    'World\'s lowest-lying country, with an average ground elevation of just 1.5 meters',
  ]],
  ['496', 'Mongolia', 'Asia', 1, false, 'Ulaanbaatar', 106.9057, 47.8864, [
    'Capital: Ulaanbaatar (coldest national capital in the world)',
    'Sparsely populated landlocked plateau sandwiched entirely between Russia and China',
    'Encompasses the northern Gobi Desert and the Altai Mountains',
  ]],
  ['104', 'Myanmar', 'Asia', 2, false, 'Naypyidaw', 96.0785, 19.7633, [
    'Capital: Naypyidaw',
    'Mainland Southeast Asian nation drained by the Irrawaddy River into the Andaman Sea',
    'Borders Bangladesh, India, China, Laos, and Thailand',
  ]],
  ['524', 'Nepal', 'Asia', 2, false, 'Kathmandu', 85.324, 27.7172, [
    'Capital: Kathmandu',
    'Landlocked Himalayan republic containing 8 of the world\'s 14 eight-thousander peaks, including Mount Everest',
    'Only sovereign country with a non-quadrilateral national flag',
  ]],
  ['408', 'North Korea', 'Asia', 2, false, 'Pyongyang', 125.7625, 39.0392, [
    'Capital: Pyongyang',
    'Occupies the northern half of the Korean Peninsula up to the Yalu and Tumen rivers',
    'Borders China, Russia (a tiny 17 km frontier), and South Korea at the 38th parallel',
  ]],
  ['512', 'Oman', 'Asia', 2, false, 'Muscat', 58.4059, 23.588, [
    'Capital: Muscat',
    'Southeastern Arabian Peninsula sultanate controlling the Musandam exclave on the Strait of Hormuz',
    'Faces the Arabian Sea and Gulf of Oman, bordered by UAE, Saudi Arabia, and Yemen',
  ]],
  ['586', 'Pakistan', 'Asia', 1, false, 'Islamabad', 73.0479, 33.6844, [
    'Capital: Islamabad',
    'South Asian nation built along the Indus River valley from the Karakoram to the Arabian Sea',
    'Home to K2, the world\'s second-highest peak',
  ]],
  ['275', 'Palestine', 'Asia', 3, true, 'Ramallah / East Jerusalem', 35.2034, 31.9038, [
    'Administrative center: Ramallah',
    'Comprises the West Bank (bordering Jordan and the Dead Sea) and the Gaza Strip on the Mediterranean',
    'Includes the historic cities of Bethlehem, Hebron, and Jericho',
  ]],
  ['608', 'Philippines', 'Asia', 1, false, 'Manila', 120.9842, 14.5995, [
    'Capital: Manila',
    'Western Pacific archipelago of over 7,600 islands anchored by Luzon, Visayas, and Mindanao',
    'Flanked by the South China Sea and the deep Philippine Trench',
  ]],
  ['634', 'Qatar', 'Asia', 2, false, 'Doha', 51.531, 25.2854, [
    'Capital: Doha',
    'Thumb-shaped peninsula jutting northward into the Persian Gulf',
    'Shares its sole land border with Saudi Arabia',
  ]],
  ['682', 'Saudi Arabia', 'Asia', 1, false, 'Riyadh', 46.6753, 24.7136, [
    'Capital: Riyadh',
    'Largest country on the Arabian Peninsula, flanked by the Red Sea and Persian Gulf',
    'Contains the Rub\' al Khali ("Empty Quarter"), the world\'s largest contiguous sand desert',
  ]],
  ['702', 'Singapore', 'Asia', 3, true, 'Singapore', 103.8198, 1.3521, [
    'Capital: Singapore (island city-state)',
    'Sits at the southern tip of the Malay Peninsula overlooking the Strait of Malacca',
    'Connected to Johor, Malaysia across the Straits of Johor by two causeways',
  ]],
  ['410', 'South Korea', 'Asia', 1, false, 'Seoul', 126.978, 37.5665, [
    'Capital: Seoul',
    'Occupies the southern half of the Korean Peninsula plus volcanic Jeju Island',
    'Flanked by the Yellow Sea to the west and the Sea of Japan (East Sea) to the east',
  ]],
  ['144', 'Sri Lanka', 'Asia', 2, false, 'Sri Jayawardenepura Kotte', 79.8612, 6.9271, [
    'Capital: Sri Jayawardenepura Kotte (commercial hub: Colombo)',
    'Teardrop-shaped Indian Ocean island separated from southern India by the Palk Strait',
    'Historically known as Ceylon and famed for its central highlands tea country',
  ]],
  ['760', 'Syria', 'Asia', 2, false, 'Damascus', 36.2765, 33.5138, [
    'Capital: Damascus (one of the world\'s oldest continuously inhabited cities)',
    'Eastern Mediterranean Levant nation crossed by the Euphrates River',
    'Borders Turkey, Iraq, Jordan, Israel, and Lebanon',
  ]],
  ['158', 'Taiwan', 'Asia', 2, false, 'Taipei', 121.5654, 25.033, [
    'Capital: Taipei',
    'Mountainous East Asian island separated from mainland China by the 180 km Taiwan Strait',
    'Home to Yu Shan (Jade Mountain), the highest peak in Northeast Asia',
  ]],
  ['762', 'Tajikistan', 'Asia', 2, false, 'Dushanbe', 68.787, 38.5598, [
    'Capital: Dushanbe',
    'Landlocked Central Asian republic where over 90% of the terrain is covered by the Pamir Mountains',
    'Borders Afghanistan, Uzbekistan, Kyrgyzstan, and China',
  ]],
  ['764', 'Thailand', 'Asia', 1, false, 'Bangkok', 100.5018, 13.7563, [
    'Capital: Bangkok',
    'Southeast Asian kingdom spanning the Chao Phraya basin down the Malay Isthmus of Kra',
    'Only Southeast Asian nation never formally colonized by a European power',
  ]],
  ['626', 'Timor-Leste', 'Asia', 2, false, 'Dili', 125.5603, -8.5569, [
    'Capital: Dili',
    'Occupies the eastern half of Timor island plus the Oecusse exclave north of Australia',
    'Asia\'s youngest sovereign state, gaining full independence in 2002',
  ]],
  ['792', 'Turkey', 'Asia', 1, false, 'Ankara', 32.8597, 39.9334, [
    'Capital: Ankara',
    'Transcontinental republic spanning Anatolia and Eastern Thrace across the Bosphorus Strait',
    'Bordered by the Black Sea to the north and the Aegean & Mediterranean to the west and south',
  ]],
  ['795', 'Turkmenistan', 'Asia', 2, false, 'Ashgabat', 58.3261, 37.9601, [
    'Capital: Ashgabat',
    'Central Asian nation on the eastern Caspian shore, mostly covered by the Karakum Desert',
    'Famous for the blazing Darvaza Gas Crater ("Door to Hell")',
  ]],
  ['784', 'United Arab Emirates', 'Asia', 2, false, 'Abu Dhabi', 54.3773, 24.4539, [
    'Capital: Abu Dhabi',
    'Federation of seven emirates on the southeastern Persian Gulf including Dubai',
    'Borders Oman and Saudi Arabia near the Strait of Hormuz',
  ]],
  ['860', 'Uzbekistan', 'Asia', 2, false, 'Tashkent', 69.2401, 41.2995, [
    'Capital: Tashkent',
    'One of only two doubly landlocked countries on Earth (alongside Liechtenstein)',
    'Historic Silk Road heartland home to Samarkand, Bukhara, and the shrinking Aral Sea',
  ]],
  ['704', 'Vietnam', 'Asia', 1, false, 'Hanoi', 105.8342, 21.0278, [
    'Capital: Hanoi',
    'S-shaped Southeast Asian nation stretching from the Red River Delta to the Mekong Delta',
    'Faces the South China Sea and features Ha Long Bay\'s limestone karsts',
  ]],
  ['887', 'Yemen', 'Asia', 2, false, 'Sana\'a', 44.2075, 15.3694, [
    'Capital: Sana\'a',
    'Occupies the southwestern corner of the Arabian Peninsula guarding the Bab el-Mandeb strait',
    'Includes the botanically unique Indian Ocean island of Socotra',
  ]],

  // ===================== AMERICAS (35 sovereign states) =====================
  ['028', 'Antigua and Barbuda', 'Americas', 3, true, 'Saint John\'s', -61.8456, 17.1274, [
    'Capital: Saint John\'s',
    'Twin-island Leeward Islands nation in the eastern Caribbean boasting 365 beaches',
    'Located just north of Guadeloupe and Montserrat',
  ]],
  ['032', 'Argentina', 'Americas', 1, false, 'Buenos Aires', -58.3816, -34.6037, [
    'Capital: Buenos Aires',
    'South America\'s second-largest nation, spanning the Pampas to wind-swept Patagonia',
    'Home to Mount Aconcagua (highest peak in the Americas) and Tierra del Fuego',
  ]],
  ['044', 'Bahamas', 'Americas', 2, false, 'Nassau', -77.3554, 25.0443, [
    'Capital: Nassau',
    'Atlantic coral archipelago of over 700 islands stretching southeast from Florida toward Cuba',
    'Home to the Exuma Cays and Dean\'s Blue Hole',
  ]],
  ['052', 'Barbados', 'Americas', 3, true, 'Bridgetown', -59.6145, 13.0969, [
    'Capital: Bridgetown',
    'Easternmost island of the Lesser Antilles, sitting solo in the Atlantic east of Saint Vincent',
    'Flat limestone island formed by coral uplift rather than volcanism',
  ]],
  ['084', 'Belize', 'Americas', 2, false, 'Belmopan', -88.7676, 17.251, [
    'Capital: Belmopan',
    'Central America\'s only English-speaking nation, facing the Caribbean Sea south of Mexico',
    'Home to the Great Blue Hole and the second-largest barrier reef in the world',
  ]],
  ['068', 'Bolivia', 'Americas', 1, false, 'La Paz / Sucre', -68.1193, -16.4897, [
    'Administrative capital: La Paz; Constitutional capital: Sucre',
    'Landlocked South American nation sharing Lake Titicaca with Peru',
    'Home to the Salar de Uyuni, the world\'s largest salt flat',
  ]],
  ['076', 'Brazil', 'Americas', 1, false, 'Brasília', -47.8825, -15.7942, [
    'Capital: Brasília',
    'South America\'s largest nation, bordering every mainland South American country except Chile and Ecuador',
    'Contains most of the Amazon Basin and the Pantanal wetlands',
  ]],
  ['124', 'Canada', 'Americas', 1, false, 'Ottawa', -75.6972, 45.4215, [
    'Capital: Ottawa',
    'World\'s second-largest country by area, boasting the longest coastline on Earth',
    'Spans from the Atlantic to the Pacific and Arctic oceans around Hudson Bay',
  ]],
  ['152', 'Chile', 'Americas', 1, false, 'Santiago', -70.6693, -33.4489, [
    'Capital: Santiago',
    'Ribbon-thin Andean nation stretching over 4,300 km from the Atacama Desert to Cape Horn',
    'Controls remote Easter Island (Rapa Nui) in the Pacific',
  ]],
  ['170', 'Colombia', 'Americas', 1, false, 'Bogotá', -74.0721, 4.711, [
    'Capital: Bogotá',
    'Only South American nation with coastlines on both the Pacific Ocean and Caribbean Sea',
    'The northern Andes split here into three parallel cordilleras',
  ]],
  ['188', 'Costa Rica', 'Americas', 2, false, 'San José', -84.0907, 9.9281, [
    'Capital: San José',
    'Central American republic wedged between Nicaragua and Panama with no standing army',
    'Spans volcanic cloud forests between the Caribbean and Pacific coasts',
  ]],
  ['192', 'Cuba', 'Americas', 1, false, 'Havana', -82.3666, 23.1136, [
    'Capital: Havana',
    'Largest island in the Caribbean, guarding the entrance to the Gulf of Mexico',
    'Lies 150 km south of Key West, Florida across the Straits of Florida',
  ]],
  ['212', 'Dominica', 'Americas', 3, true, 'Roseau', -61.387, 15.3017, [
    'Capital: Roseau',
    'Rugged volcanic Lesser Antilles island nicknamed the "Nature Island of the Caribbean"',
    'Sits directly between the French overseas islands of Guadeloupe and Martinique',
  ]],
  ['214', 'Dominican Republic', 'Americas', 2, false, 'Santo Domingo', -69.9312, 18.4861, [
    'Capital: Santo Domingo',
    'Occupies the eastern two-thirds of the island of Hispaniola',
    'Contains Pico Duarte, the highest mountain in the Caribbean',
  ]],
  ['218', 'Ecuador', 'Americas', 2, false, 'Quito', -78.4678, -0.1807, [
    'Capital: Quito (second-highest capital city in the world)',
    'Named for the equator passing right through it, home to Cotopaxi and Chimborazo',
    'Includes the Pacific Galápagos Islands 1,000 km offshore',
  ]],
  ['222', 'El Salvador', 'Americas', 2, false, 'San Salvador', -89.2182, 13.6929, [
    'Capital: San Salvador',
    'Smallest and most densely populated country in Central America',
    'Only Central American nation without a Caribbean Sea coastline',
  ]],
  ['308', 'Grenada', 'Americas', 3, true, 'Saint George\'s', -61.7486, 12.0561, [
    'Capital: Saint George\'s',
    'Southern Windward Islands nation known as the "Spice Isle" for its nutmeg and mace',
    'Located north of Trinidad and Tobago in the southeastern Caribbean',
  ]],
  ['320', 'Guatemala', 'Americas', 2, false, 'Guatemala City', -90.5069, 14.6349, [
    'Capital: Guatemala City',
    'Most populous Central American nation, home to Mayan Tikal and volcanic Lake Atitlán',
    'Borders Mexico, Belize, Honduras, and El Salvador',
  ]],
  ['328', 'Guyana', 'Americas', 2, false, 'Georgetown', -58.1551, 6.8013, [
    'Capital: Georgetown',
    'South America\'s only English-speaking sovereign nation, on the northern Atlantic coast',
    'Home to Kaieteur Falls and densely forested Guiana Shield highlands',
  ]],
  ['332', 'Haiti', 'Americas', 2, false, 'Port-au-Prince', -72.3074, 18.5944, [
    'Capital: Port-au-Prince',
    'Occupies the western third of the Caribbean island of Hispaniola',
    'World\'s first independent Black-led republic (1804)',
  ]],
  ['340', 'Honduras', 'Americas', 2, false, 'Tegucigalpa', -87.2068, 14.0723, [
    'Capital: Tegucigalpa',
    'Central American nation with a long Caribbean Mosquito Coast and tiny Gulf of Fonseca Pacific shore',
    'Home to the Mayan ruins of Copán and the Bay Islands',
  ]],
  ['388', 'Jamaica', 'Americas', 2, false, 'Kingston', -76.7936, 17.9714, [
    'Capital: Kingston',
    'Third-largest island in the Greater Antilles, lying directly south of Cuba',
    'Defined by the Blue Mountains and limestone Cockpit Country',
  ]],
  ['484', 'Mexico', 'Americas', 1, false, 'Mexico City', -99.1332, 19.4326, [
    'Capital: Mexico City',
    'Spans the Baja California Peninsula, Sierra Madre mountains, and the Yucatán Peninsula',
    'Flanked by the Pacific Ocean, Gulf of Mexico, and Caribbean Sea',
  ]],
  ['558', 'Nicaragua', 'Americas', 2, false, 'Managua', -86.2362, 12.115, [
    'Capital: Managua',
    'Largest country in Central America, containing giant freshwater Lake Nicaragua',
    'Sits between Honduras to the north and Costa Rica to the south',
  ]],
  ['591', 'Panama', 'Americas', 2, false, 'Panama City', -79.5199, 8.9824, [
    'Capital: Panama City',
    'S-shaped isthmus linking North and South America, famous for its interoceanic canal',
    'Home to the roadless Darién Gap rainforest bordering Colombia',
  ]],
  ['600', 'Paraguay', 'Americas', 2, false, 'Asunción', -57.5759, -25.2637, [
    'Capital: Asunción',
    'Landlocked South American republic divided by the Paraguay River into the Chaco and lush east',
    'Shares the colossal Itaipu Dam on the Paraná River with Brazil',
  ]],
  ['604', 'Peru', 'Americas', 1, false, 'Lima', -77.0428, -12.0464, [
    'Capital: Lima',
    'Pacific Andean nation spanning coastal desert, high cordillera, and Amazon rainforest',
    'Home to Machu Picchu, the Nazca Lines, and the headwaters of the Amazon',
  ]],
  ['659', 'Saint Kitts and Nevis', 'Americas', 3, true, 'Basseterre', -62.7177, 17.3026, [
    'Capital: Basseterre',
    'Smallest sovereign state in the Western Hemisphere by both area and population',
    'Two volcanic Leeward Islands separated by a 3 km channel called The Narrows',
  ]],
  ['662', 'Saint Lucia', 'Americas', 3, true, 'Castries', -60.9789, 14.0101, [
    'Capital: Castries',
    'Windward Islands nation iconic for its twin volcanic spires, the Pitons',
    'Sits just south of Martinique and north of Saint Vincent',
  ]],
  ['670', 'Saint Vincent and the Grenadines', 'Americas', 3, true, 'Kingstown', -61.2248, 13.1587, [
    'Capital: Kingstown',
    'Eastern Caribbean chain stretching south from volcanic Saint Vincent toward Grenada',
    'Home to the active La Soufrière volcano',
  ]],
  ['740', 'Suriname', 'Americas', 2, false, 'Paramaribo', -55.2038, 5.852, [
    'Capital: Paramaribo',
    'Smallest sovereign country in South America and the only Dutch-speaking nation on the continent',
    'Wedged between Guyana and French Guiana with over 90% rainforest cover',
  ]],
  ['780', 'Trinidad and Tobago', 'Americas', 2, false, 'Port of Spain', -61.5189, 10.6596, [
    'Capital: Port of Spain',
    'Southernmost Caribbean island republic lying just 11 km off the coast of Venezuela',
    'Home to Pitch Lake, the world\'s largest natural asphalt deposit',
  ]],
  ['840', 'United States', 'Americas', 1, false, 'Washington, D.C.', -77.0369, 38.9072, [
    'Capital: Washington, D.C.',
    'Transcontinental republic spanning from the Atlantic to Pacific plus Alaska and Hawaii',
    'Drained centrally by the Mississippi-Missouri river system and bounded north by the Great Lakes',
  ]],
  ['858', 'Uruguay', 'Americas', 2, false, 'Montevideo', -56.1645, -34.9011, [
    'Capital: Montevideo',
    'Rolling grassland nation tucked along the northern shore of the Río de la Plata estuary',
    'Bordered solely by Brazil to the north and Argentina across the Uruguay River',
  ]],
  ['862', 'Venezuela', 'Americas', 1, false, 'Caracas', -66.9036, 10.4806, [
    'Capital: Caracas',
    'Northern South American republic home to Angel Falls, the world\'s tallest uninterrupted waterfall',
    'Contains the Orinoco River basin and brackish Lake Maracaibo',
  ]],

  // ===================== AFRICA (54 sovereign states) =====================
  ['012', 'Algeria', 'Africa', 1, false, 'Algiers', 3.0588, 36.7538, [
    'Capital: Algiers',
    'Largest country in Africa, stretching from the Mediterranean Atlas Mountains deep into the Sahara',
    'Borders seven nations including Morocco, Tunisia, Libya, Mali, and Niger',
  ]],
  ['024', 'Angola', 'Africa', 1, false, 'Luanda', 13.2343, -8.8383, [
    'Capital: Luanda',
    'Southwestern African Atlantic nation that includes the oil-rich northern exclave of Cabinda',
    'Borders Namibia, Zambia, and both Congos',
  ]],
  ['204', 'Benin', 'Africa', 2, false, 'Porto-Novo', 2.6289, 6.4969, [
    'Capital: Porto-Novo (economic hub: Cotonou)',
    'Keyhole-shaped West African republic on the Bight of Benin between Togo and Nigeria',
    'Historic home of the Kingdom of Dahomey',
  ]],
  ['072', 'Botswana', 'Africa', 2, false, 'Gaborone', 25.9231, -24.6282, [
    'Capital: Gaborone',
    'Landlocked Southern African nation dominated by the Kalahari Desert and the lush Okavango Delta',
    'Touches Zambia, Zimbabwe, and Namibia at the Kazungula quadripoint zone',
  ]],
  ['854', 'Burkina Faso', 'Africa', 2, false, 'Ouagadougou', -1.5197, 12.3714, [
    'Capital: Ouagadougou',
    'Landlocked Sahelian nation whose name means "Land of Upright People"',
    'Source of the Black, White, and Red Volta rivers, surrounded by six West African states',
  ]],
  ['108', 'Burundi', 'Africa', 2, false, 'Gitega', 29.9246, -3.4264, [
    'Capital: Gitega (largest city: Bujumbura)',
    'Small, densely populated East African Great Lakes nation on the northeast shore of Lake Tanganyika',
    'Bordered by Rwanda to the north, Tanzania to the east, and DR Congo to the west',
  ]],
  ['132', 'Cabo Verde', 'Africa', 3, true, 'Praia', -23.5087, 14.933, [
    'Capital: Praia',
    'Volcanic Atlantic archipelago of 10 islands situated 570 km west of Senegal',
    'Divided into the windward Barlavento and leeward Sotavento island groups',
  ]],
  ['120', 'Cameroon', 'Africa', 2, false, 'Yaoundé', 11.5021, 3.848, [
    'Capital: Yaoundé',
    'Triangular Central-West African nation reaching from the Gulf of Guinea to Lake Chad',
    'Home to active volcanic Mount Cameroon and both French and English official languages',
  ]],
  ['140', 'Central African Republic', 'Africa', 2, false, 'Bangui', 18.5582, 4.3947, [
    'Capital: Bangui',
    'Landlocked nation at the geographic heart of the continent, bounded south by the Ubangi River',
    'Borders Chad, Sudan, South Sudan, DR Congo, Republic of the Congo, and Cameroon',
  ]],
  ['148', 'Chad', 'Africa', 2, false, 'N\'Djamena', 15.0557, 12.1348, [
    'Capital: N\'Djamena',
    'Landlocked Saharan-Sahelian giant named for its shrinking southwestern lake',
    'Home to the Tibesti Mountains, the Sahara\'s highest range',
  ]],
  ['174', 'Comoros', 'Africa', 3, true, 'Moroni', 43.2551, -11.7172, [
    'Capital: Moroni',
    'Volcanic Indian Ocean archipelago sitting at the northern mouth of the Mozambique Channel',
    'Located directly between Mozambique and northern Madagascar',
  ]],
  ['178', 'Republic of the Congo', 'Africa', 2, false, 'Brazzaville', 15.2429, -4.2634, [
    'Capital: Brazzaville (facing Kinshasa directly across the Congo River)',
    'Equatorial forest nation straddling the western bank of the Congo River to the Atlantic',
    'Sandwiched between Gabon, Cameroon, CAR, and the much larger DR Congo',
  ]],
  ['384', 'Côte d\'Ivoire', 'Africa', 2, false, 'Yamoussoukro', -5.2893, 6.8276, [
    'Capital: Yamoussoukro (commercial capital: Abidjan)',
    'West African Gulf of Guinea nation that produces over a third of the world\'s cocoa',
    'Borders Liberia, Guinea, Mali, Burkina Faso, and Ghana',
  ]],
  ['180', 'Democratic Republic of the Congo', 'Africa', 1, false, 'Kinshasa', 15.2663, -4.4419, [
    'Capital: Kinshasa',
    'Africa\'s second-largest country, encompassing the vast Congo Basin with a tiny 37 km Atlantic coast',
    'Borders nine countries and Lake Tanganyika along the East African Rift',
  ]],
  ['262', 'Djibouti', 'Africa', 2, false, 'Djibouti', 43.1456, 11.5721, [
    'Capital: Djibouti City',
    'Tiny Horn of Africa nation guarding the strategic Bab el-Mandeb entrance to the Red Sea',
    'Home to Lake Assal, Africa\'s lowest point at -155 meters',
  ]],
  ['818', 'Egypt', 'Africa', 1, false, 'Cairo', 31.2357, 30.0444, [
    'Capital: Cairo',
    'Transcontinental Nile Valley nation linking Africa to Asia via the Sinai Peninsula and Suez Canal',
    'Faces both the Mediterranean Sea and the Red Sea',
  ]],
  ['226', 'Equatorial Guinea', 'Africa', 2, false, 'Malabo', 8.7832, 3.7504, [
    'Capital: Malabo (located on Bioko Island off Cameroon)',
    'Africa\'s only Spanish-speaking sovereign nation, split between mainland Río Muni and Bioko Island',
    'Sits on the Gulf of Guinea between Cameroon and Gabon',
  ]],
  ['232', 'Eritrea', 'Africa', 2, false, 'Asmara', 38.9251, 15.3229, [
    'Capital: Asmara',
    'Red Sea Horn of Africa nation stretching along a 1,150 km coastline from Sudan to Djibouti',
    'Includes the Dahlak Archipelago and sits just north of Ethiopia',
  ]],
  ['748', 'Eswatini', 'Africa', 2, false, 'Mbabane', 31.1367, -26.3054, [
    'Capital: Mbabane (royal capital: Lobamba)',
    'Small landlocked Southern African monarchy formerly known as Swaziland',
    'Surrounded almost entirely by South Africa, with a short eastern border on Mozambique',
  ]],
  ['231', 'Ethiopia', 'Africa', 1, false, 'Addis Ababa', 38.7578, 9.0192, [
    'Capital: Addis Ababa (headquarters of the African Union)',
    'World\'s most populous landlocked nation, perched atop the Abyssinian Highlands',
    'Source of the Blue Nile at Lake Tana and home to the Danakil Depression',
  ]],
  ['266', 'Gabon', 'Africa', 2, false, 'Libreville', 9.4673, 0.4162, [
    'Capital: Libreville',
    'Equatorial Atlantic nation with nearly 88% tropical rainforest cover',
    'Drained by the Ogooué River between Equatorial Guinea, Cameroon, and Republic of the Congo',
  ]],
  ['270', 'Gambia', 'Africa', 2, false, 'Banjul', -16.579, 13.4549, [
    'Capital: Banjul',
    'Mainland Africa\'s smallest country, hugging both banks of a single winding river',
    'Surrounded on all land sides entirely by Senegal',
  ]],
  ['288', 'Ghana', 'Africa', 1, false, 'Accra', -0.187, 5.6037, [
    'Capital: Accra',
    'West African Gulf of Guinea nation containing Lake Volta, the world\'s largest artificial lake by surface area',
    'Crossed directly by the Prime Meridian (0° longitude)',
  ]],
  ['324', 'Guinea', 'Africa', 2, false, 'Conakry', -13.6785, 9.6412, [
    'Capital: Conakry',
    'West African Atlantic nation whose Fouta Djallon highlands feed the Niger, Senegal, and Gambia rivers',
    'Curving inland between Sierra Leone, Liberia, Côte d\'Ivoire, Mali, and Senegal',
  ]],
  ['624', 'Guinea-Bissau', 'Africa', 2, false, 'Bissau', -15.5984, 11.8817, [
    'Capital: Bissau',
    'Portuguese-speaking West African coastal nation famed for the Bijagós Archipelago',
    'Tucked between Senegal to the north and Guinea to the south',
  ]],
  ['404', 'Kenya', 'Africa', 1, false, 'Nairobi', 36.8219, -1.2921, [
    'Capital: Nairobi',
    'East African nation bisected by both the Equator and the Great Rift Valley',
    'Borders Lake Victoria and the Indian Ocean, home to Mount Kenya and the Maasai Mara',
  ]],
  ['426', 'Lesotho', 'Africa', 2, false, 'Maseru', 27.4833, -29.3167, [
    'Capital: Maseru',
    'Enclaved "Kingdom in the Sky" completely surrounded by South Africa',
    'Only independent state in the world lying entirely above 1,000 meters elevation',
  ]],
  ['430', 'Liberia', 'Africa', 2, false, 'Monrovia', -10.7969, 6.3156, [
    'Capital: Monrovia (named after U.S. President James Monroe)',
    'West African Atlantic republic founded in the 19th century by freed African Americans',
    'Situated between Sierra Leone, Guinea, and Côte d\'Ivoire',
  ]],
  ['434', 'Libya', 'Africa', 1, false, 'Tripoli', 13.1913, 32.8872, [
    'Capital: Tripoli',
    'North African nation with the longest Mediterranean coastline in Africa along the Gulf of Sidra',
    'Over 90% desert, bridging Tunisia & Algeria to Egypt',
  ]],
  ['450', 'Madagascar', 'Africa', 1, false, 'Antananarivo', 47.5079, -18.8792, [
    'Capital: Antananarivo',
    'World\'s fourth-largest island, separated from mainland Africa by the Mozambique Channel',
    'Evolutionary hotspot famous for endemic lemurs and baobab avenues',
  ]],
  ['454', 'Malawi', 'Africa', 2, false, 'Lilongwe', 33.7741, -13.9626, [
    'Capital: Lilongwe',
    'Slender landlocked East-Southern African republic hugging the western shore of Africa\'s third-largest lake',
    'Wedged between Tanzania, Mozambique, and Zambia',
  ]],
  ['466', 'Mali', 'Africa', 2, false, 'Bamako', -8.0029, 12.6392, [
    'Capital: Bamako',
    'Landlocked West African giant straddling the Sahara and the great northern bend of the Niger River',
    'Home to historic Timbuktu and the mud-brick Great Mosque of Djenné',
  ]],
  ['478', 'Mauritania', 'Africa', 2, false, 'Nouakchott', -15.9582, 18.0735, [
    'Capital: Nouakchott',
    'Saharan Atlantic nation bridging the Arab Maghreb and Sub-Saharan West Africa',
    'Home to the striking Richat Structure ("Eye of the Sahara")',
  ]],
  ['480', 'Mauritius', 'Africa', 3, true, 'Port Louis', 57.5012, -20.1609, [
    'Capital: Port Louis',
    'Mascarene island nation in the Indian Ocean roughly 900 km east of Madagascar',
    'Historic sole habitat of the extinct flightless dodo',
  ]],
  ['504', 'Morocco', 'Africa', 1, false, 'Rabat', -6.8498, 34.0209, [
    'Capital: Rabat',
    'Northwestern African kingdom flanking the Strait of Gibraltar across from Spain',
    'Crossed by the snow-capped High Atlas Mountains with both Atlantic and Mediterranean coasts',
  ]],
  ['508', 'Mozambique', 'Africa', 2, false, 'Maputo', 32.5732, -25.9692, [
    'Capital: Maputo',
    'Long Portuguese-speaking Indian Ocean nation facing Madagascar across its namesake channel',
    'Drained by the lower Zambezi and Limpopo rivers',
  ]],
  ['516', 'Namibia', 'Africa', 2, false, 'Windhoek', 17.0658, -22.5609, [
    'Capital: Windhoek',
    'Arid southwestern African nation famous for the Skeleton Coast and the red dunes of Sossusvlei',
    'Features the narrow northeastern Caprivi Strip reaching the Zambezi River',
  ]],
  ['562', 'Niger', 'Africa', 2, false, 'Niamey', 2.1254, 13.5116, [
    'Capital: Niamey',
    'Landlocked West African giant spanning the Sahara\'s Aïr Mountains and Ténéré Desert',
    'Named for the river flowing through its southwestern corner',
  ]],
  ['566', 'Nigeria', 'Africa', 1, false, 'Abuja', 7.4951, 9.0579, [
    'Capital: Abuja (largest city: Lagos)',
    'Africa\'s most populous country, anchored by the confluence of the Niger and Benue rivers',
    'Faces the Gulf of Guinea between Benin and Cameroon',
  ]],
  ['646', 'Rwanda', 'Africa', 2, false, 'Kigali', 30.0619, -1.9441, [
    'Capital: Kigali',
    'Highland East African republic known as the "Land of a Thousand Hills"',
    'Borders Lake Kivu and the Virunga Volcanoes just south of Uganda',
  ]],
  ['678', 'São Tomé and Príncipe', 'Africa', 3, true, 'São Tomé', 6.7273, 0.3365, [
    'Capital: São Tomé',
    'Africa\'s second-smallest sovereign state, comprising two volcanic islands right on the Equator',
    'Located in the Gulf of Guinea off the coast of Gabon',
  ]],
  ['686', 'Senegal', 'Africa', 2, false, 'Dakar', -17.4677, 14.7167, [
    'Capital: Dakar (on the Cap-Vert Peninsula, mainland Africa\'s westernmost point)',
    'West African Atlantic nation that almost completely encloses the Gambia',
    'Bounded on the north by the Senegal River bordering Mauritania',
  ]],
  ['690', 'Seychelles', 'Africa', 3, true, 'Victoria', 55.4513, -4.6191, [
    'Capital: Victoria',
    'Africa\'s smallest and least populous nation, an Indian Ocean archipelago of 115 islands',
    'Situated roughly 1,500 km east of Kenya and northeast of Madagascar',
  ]],
  ['694', 'Sierra Leone', 'Africa', 2, false, 'Freetown', -13.2317, 8.4657, [
    'Capital: Freetown',
    'Circular West African Atlantic nation whose name means "Lion Mountains"',
    'Situated on the coast between Guinea and Liberia',
  ]],
  ['706', 'Somalia', 'Africa', 2, false, 'Mogadishu', 45.3182, 2.0469, [
    'Capital: Mogadishu',
    'Forms the outer tip of the Horn of Africa with mainland Africa\'s longest coastline',
    'Faces both the Gulf of Aden and the Indian Ocean',
  ]],
  ['710', 'South Africa', 'Africa', 1, false, 'Pretoria / Cape Town', 28.2293, -25.7479, [
    'Three capitals: Pretoria (executive), Cape Town (legislative), Bloemfontein (judicial)',
    'Occupies the southern tip of the continent where the Atlantic and Indian oceans meet at Cape Agulhas',
    'Completely surrounds Lesotho and wraps around Eswatini',
  ]],
  ['728', 'South Sudan', 'Africa', 2, false, 'Juba', 31.5825, 4.8594, [
    'Capital: Juba',
    'World\'s youngest sovereign state (independent 2011), drained by the White Nile',
    'Contains the Sudd, one of the largest tropical wetlands on Earth',
  ]],
  ['729', 'Sudan', 'Africa', 1, false, 'Khartoum', 32.5599, 15.5007, [
    'Capital: Khartoum (where the Blue and White Nile rivers unite)',
    'Northeastern African nation spanning the Nubian Desert and Red Sea coast south of Egypt',
    'Home to more ancient pyramids than Egypt at Meroë',
  ]],
  ['834', 'Tanzania', 'Africa', 1, false, 'Dodoma', 35.7516, -6.163, [
    'Capital: Dodoma (largest city: Dar es Salaam)',
    'East African Indian Ocean nation home to Mount Kilimanjaro, the Serengeti, and Zanzibar',
    'Borders all three of Africa\'s largest lakes: Victoria, Tanganyika, and Malawi',
  ]],
  ['768', 'Togo', 'Africa', 2, false, 'Lomé', 1.2228, 6.1319, [
    'Capital: Lomé',
    'Narrow north-south West African strip running inland from a 56 km Gulf of Guinea coast',
    'Sandwiched tightly between Ghana and Benin',
  ]],
  ['788', 'Tunisia', 'Africa', 2, false, 'Tunis', 10.1815, 36.8065, [
    'Capital: Tunis',
    'Contains Cape Angela, the northernmost point on the African continent',
    'Sits between Algeria and Libya across the Strait of Sicily from Italy, site of ancient Carthage',
  ]],
  ['800', 'Uganda', 'Africa', 2, false, 'Kampala', 32.5825, 0.3476, [
    'Capital: Kampala',
    'Landlocked East African republic straddling the Equator along the northern shore of Lake Victoria',
    'Where the White Nile exits Lake Victoria and cascades over Murchison Falls',
  ]],
  ['894', 'Zambia', 'Africa', 2, false, 'Lusaka', 28.3228, -15.3875, [
    'Capital: Lusaka',
    'Butterfly-shaped landlocked Southern African nation drained by the Zambezi River',
    'Shares Victoria Falls (Mosi-oa-Tunya) on its southern border with Zimbabwe',
  ]],
  ['716', 'Zimbabwe', 'Africa', 2, false, 'Harare', 31.0335, -17.8252, [
    'Capital: Harare',
    'Landlocked Southern African plateau bounded by the Zambezi to the north and Limpopo to the south',
    'Named after the medieval stone ruins of Great Zimbabwe',
  ]],

  // ===================== OCEANIA (13 sovereign states, World mode) =====================
  ['036', 'Australia', 'Oceania', 1, false, 'Canberra', 149.13, -35.2809, [
    'Capital: Canberra',
    'World\'s smallest continent and sixth-largest country, ringed by the Great Barrier Reef to the northeast',
    'Home to Uluru, the Outback, and the island state of Tasmania',
  ]],
  ['242', 'Fiji', 'Oceania', 2, false, 'Suva', 178.4501, -18.1248, [
    'Capital: Suva',
    'South Pacific Melanesian archipelago of over 330 islands centered on Viti Levu and Vanua Levu',
    'Straddles the 180th meridian (antimeridian) northeast of New Zealand',
  ]],
  ['296', 'Kiribati', 'Oceania', 3, true, 'Tarawa', 173.0176, 1.3291, [
    'Capital: South Tarawa',
    'Only sovereign country situated in all four hemispheres (North, South, East, and West)',
    'Spans the Gilbert, Phoenix, and Line coral atoll chains across the central Pacific',
  ]],
  ['584', 'Marshall Islands', 'Oceania', 3, true, 'Majuro', 171.3725, 7.0897, [
    'Capital: Majuro',
    'Micronesian nation of 29 coral atolls arranged in the Ratak and Ralik chains',
    'Includes Bikini Atoll in the northern central Pacific',
  ]],
  ['583', 'Micronesia', 'Oceania', 3, true, 'Palikir', 158.1611, 6.9248, [
    'Capital: Palikir (on Pohnpei)',
    'Federated Pacific island nation spanning Yap, Chuuk, Pohnpei, and Kosrae north of Papua New Guinea',
    'Spread across 607 islands in the western Pacific Caroline archipelago',
  ]],
  ['520', 'Nauru', 'Oceania', 3, true, 'Yaren', 166.9209, -0.5477, [
    'Administrative center: Yaren (no official capital)',
    'World\'s smallest island nation (21 km²), a single raised phosphate rock just south of the Equator',
    'Located in Micronesia northeast of the Solomon Islands',
  ]],
  ['554', 'New Zealand', 'Oceania', 1, false, 'Wellington', 174.7762, -41.2865, [
    'Capital: Wellington (world\'s southernmost sovereign capital)',
    'Southwestern Pacific nation of two main islands separated by the Cook Strait',
    'Home to the Southern Alps, Fiordland, and geothermal Rotorua',
  ]],
  ['585', 'Palau', 'Oceania', 3, true, 'Ngerulmud', 134.6243, 7.5004, [
    'Capital: Ngerulmud (world\'s least populous capital)',
    'Western Pacific archipelago east of the Philippines famous for its limestone Rock Islands',
    'Home to Jellyfish Lake and some of the Pacific\'s richest coral reefs',
  ]],
  ['598', 'Papua New Guinea', 'Oceania', 2, false, 'Port Moresby', 147.1803, -9.4438, [
    'Capital: Port Moresby',
    'Occupies the eastern half of the world\'s second-largest island just north of Australia across the Torres Strait',
    'Most linguistically diverse country on Earth with over 800 living languages',
  ]],
  ['882', 'Samoa', 'Oceania', 3, true, 'Apia', -171.7514, -13.8507, [
    'Capital: Apia',
    'Polynesian South Pacific nation made up mainly of Savai\'i and Upolu islands',
    'Sits just west of American Samoa and east of the International Date Line',
  ]],
  ['090', 'Solomon Islands', 'Oceania', 2, false, 'Honiara', 159.9729, -9.4456, [
    'Capital: Honiara (on Guadalcanal)',
    'Melanesian archipelago of six major islands stretching southeast from Papua New Guinea',
    'Flanked by the Coral Sea and the South Pacific Ocean',
  ]],
  ['776', 'Tonga', 'Oceania', 3, true, 'Nuku\'alofa', -175.1982, -21.1394, [
    'Capital: Nuku\'alofa',
    'Polynesian kingdom of 171 islands known as the "Friendly Islands", just west of the International Date Line',
    'Lies south of Samoa and east of Fiji along the Tonga Trench',
  ]],
  ['548', 'Vanuatu', 'Oceania', 2, false, 'Port Vila', 168.3273, -17.7333, [
    'Capital: Port Vila',
    'Y-shaped Melanesian volcanic archipelago of ~80 islands in the South Pacific',
    'Located east of northern Australia and west of Fiji',
  ]],
];

/** Complete set of 44 sovereign landlocked nations (3-digit ISO numeric codes) */
export const LANDLOCKED_ISO_CODES: ReadonlySet<string> = new Set([
  // Europe (14)
  '020', '040', '112', '203', '348', '438', '442',
  '498', '807', '674', '688', '703', '756', '336',
  // Asia (12)
  '004', '051', '031', '064', '398', '417',
  '418', '496', '524', '762', '795', '860',
  // Americas (2)
  '068', '600',
  // Africa (16)
  '072', '854', '108', '140', '148', '748', '231', '426',
  '454', '466', '562', '646', '728', '800', '894', '716',
]);

export const COUNTRIES_DATA: Record<string, CountryMeta> = Object.fromEntries(
  RAW_COUNTRIES.map(
    ([isoNumeric, name, region, tier, isMicrostate, capital, lon, lat, nerdClues]) => [
      isoNumeric,
      {
        isoNumeric,
        name,
        region,
        tier,
        isMicrostate,
        isLandlocked: LANDLOCKED_ISO_CODES.has(isoNumeric),
        capital,
        capitalCoords: [lon, lat],
        nerdClues,
      },
    ]
  )
);

export const ALL_COUNTRIES_LIST: CountryMeta[] = Object.values(COUNTRIES_DATA);

export function getRegionCountries(region: string): CountryMeta[] {
  if (region === 'World') return ALL_COUNTRIES_LIST;
  return ALL_COUNTRIES_LIST.filter((c) => c.region === region);
}

