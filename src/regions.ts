import type { Region } from './types';

export const CHALLENGES_PER_REGION = 6;

export const REGIONS: Region[] = [
  { id: 'meadow', name: 'Ängsmarken', subtitle: 'Ditt första stora äventyr', topic: 'Plus, minus och mönster till 20', color: '#85c964', skin: 'explorer', skinName: 'Upptäckaren', skinColors: ['#ecaa4a', '#466d79', '#624833'] },
  { id: 'birch', name: 'Björkskogen', subtitle: 'Följ stigen mellan träden', topic: 'Plus och minus till 20', color: '#62bd96', skin: 'forester', skinName: 'Skogsvännen', skinColors: ['#57905f', '#68574a', '#715336'] },
  { id: 'mountains', name: 'Stenbergen', subtitle: 'Nya höjder väntar', topic: 'Tal till 100 och lika grupper', color: '#9eafbf', skin: 'miner', skinName: 'Bergsbyggaren', skinColors: ['#839bab', '#4b5969', '#e5b54d'] },
  { id: 'desert', name: 'Ökenbyn', subtitle: 'Upptäck den gyllene byn', topic: 'Multiplikationstabeller', color: '#e7bf6a', skin: 'adventurer', skinName: 'Äventyraren', skinColors: ['#df7957', '#65556f', '#694731'] },
  { id: 'cavern', name: 'Kristallgrottan', subtitle: 'Låt kristallerna lysa', topic: 'Division och likadelning', color: '#a893e5', skin: 'mage', skinName: 'Kristallmagikern', skinColors: ['#9977c2', '#615076', '#876047'] },
  { id: 'snow', name: 'Snöriket', subtitle: 'Ett gnistrande vinterland', topic: 'Bråk, tid och pengar', color: '#91d4e5', skin: 'frost', skinName: 'Frostväktaren', skinColors: ['#8ecad8', '#627c9a', '#d8c8a9'] },
  { id: 'mushrooms', name: 'Svampöarna', subtitle: 'Mellan stora svampar', topic: 'Decimaltal och geometri', color: '#e997a9', skin: 'mushroom', skinName: 'Svampvandraren', skinColors: ['#cd7474', '#6f7e5d', '#78573d'] },
  { id: 'sky', name: 'Himmelstornet', subtitle: 'Ditt äventyr når molnen', topic: 'Mönster och kluriga problem', color: '#d9bc72', skin: 'royal', skinName: 'Himlens mästare', skinColors: ['#6e83ba', '#4d507b', '#e3b64f'] },
  { id: 'coral', name: 'Korallkusten', subtitle: 'Över laguner och snäckstränder', topic: 'Bråk och volymenheter', color: '#65c9c4', skin: 'pearl', skinName: 'Korallspanaren', skinColors: ['#f38e86', '#4c7a8a', '#d4b28b'] },
  { id: 'jungle', name: 'Djungeltemplet', subtitle: 'Hitta vägen till det gömda templet', topic: 'Procent och skala', color: '#56a86b', skin: 'ranger', skinName: 'Tempelväktaren', skinColors: ['#7baa4c', '#576647', '#b28a51'] },
  { id: 'volcano', name: 'Vulkanön', subtitle: 'Följ säkra broar över lavan', topic: 'Area och volym', color: '#e88052', skin: 'ember', skinName: 'Lavavandraren', skinColors: ['#e56e45', '#494c60', '#3b3038'] },
  { id: 'robots', name: 'Robotstaden', subtitle: 'Kugghjul, antenner och kluriga maskiner', topic: 'Talmaskiner och mönster', color: '#7bcbd3', skin: 'engineer', skinName: 'Robotbyggaren', skinColors: ['#7dcdd3', '#566782', '#f2c65c'] },
  { id: 'moon', name: 'Månbasen', subtitle: 'Ett klurigt steg på månen', topic: 'Tid, sträcka och hastighet', color: '#b3b3df', skin: 'astronaut', skinName: 'Månutforskaren', skinColors: ['#dbe5ed', '#687896', '#9fa4bd'] },
  { id: 'rainbow', name: 'Regnbågsslottet', subtitle: 'Samla färgerna till den stora finalen', topic: 'Kombinationer och problemlösning', color: '#cf93d6', skin: 'prismatic', skinName: 'Regnbågsmästaren', skinColors: ['#b483e5', '#4e6f97', '#f4cb67'] },
];

export const TOTAL_CHALLENGES = REGIONS.length * CHALLENGES_PER_REGION;
