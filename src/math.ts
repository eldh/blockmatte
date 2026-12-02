import type { MathProblem } from './types';

const display = (value: number): string => String(value).replace('.', ',');

/** Each challenge has its own random stream, so visiting order never changes a problem. */
export function generateProblem(region: number, challenge: number, seed: number): MathProblem {
  if (!Number.isInteger(region) || region < 0 || region > 7 ||
      !Number.isInteger(challenge) || challenge < 0 || challenge > 5 || !Number.isFinite(seed)) {
    throw new RangeError('Okänd matteutmaning');
  }
  let state = ((seed >>> 0) ^ Math.imul(region + 1, 0x9e3779b1) ^ Math.imul(challenge + 1, 0x85ebca6b)) >>> 0;
  const random = (min: number, max: number): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return min + Math.floor(((value ^ (value >>> 14)) >>> 0) / 4294967296 * (max - min + 1));
  };
  const problem = (title: string, prompt: string, answer: number, hint: string, explanation: string, topic: string): MathProblem =>
    ({ title, prompt, answer, hint, explanation, topic });

  switch (region) {
    case 0: {
      const a = random(6, 9);
      const b = random(4, 8);
      switch (challenge) {
        case 0: return problem('Samla blommor', `Du plockar ${a} blommor på ängen och ${b} blommor vid bäcken. Hur många blommor har du tillsammans?`, a + b,
          'Dela upp blommorna från bäcken så att du först får tio blommor tillsammans. Lägg sedan till resten.', `${a} blommor och ${b} blommor blir ${a + b} blommor.`, 'Addition till 20');
        case 1: return problem('Hungriga får', `Du har ${a + b} äpplen. Fåren äter ${b} av dem. Hur många äpplen har du kvar?`, a,
          'Rita äpplena och stryk över dem som fåren äter. Använd tio som en hållplats om det hjälper.', `Vi tar bort ${b} från ${a + b}. Då finns ${a} äpplen kvar.`, 'Subtraktion till 20');
        case 2: return problem('Bygg till tjugo', `Du behöver 20 block till en mur och har redan ${a + b} block. Hur många fler block behöver du samla?`, 20 - a - b,
          'Räkna först upp till nästa tiotal. Hur många block behöver du lägga till?', `${a + b} + ${20 - a - b} = 20. Det saknas ${20 - a - b} block.`, 'Saknat tal');
        case 3: return problem('Två lika högar', `Du har två högar med ${a} frön i varje hög. Hur många frön har du tillsammans?`, a * 2,
          'Rita två högar med lika många frön och räkna alla frön.', `Två högar med ${a} frön ger ${a} + ${a} = ${a * 2} frön.`, 'Dubbelt');
        case 4: return problem('Jämför korgarna', `Mira har ${a + b} bär. Lo har ${a} bär. Hur många fler bär har Mira än Lo?`, b,
          'Para ihop ett av Miras bär med ett av Los. Räkna bären som blir över.', `Skillnaden är ${a + b} − ${a} = ${b} bär.`, 'Jämföra antal');
        default: {
          const start = random(3, 7);
          const step = random(2, 4);
          return problem('Blommornas mönster', `I den första rabatten växer ${start} blommor, i den andra ${start + step} och i den tredje ${start + step * 2}. Varje rabatt har lika många fler blommor än rabatten före. Hur många blommor växer i den fjärde rabatten?`, start + step * 3,
            'Jämför två tal bredvid varandra. Hur mycket ökar antalet varje gång?', `Talen ökar med ${step}. Nästa tal är ${start + step * 2} + ${step} = ${start + step * 3}.`, 'Taluppfattning');
        }
      }
    }
    case 1: {
      const a = random(6, 12);
      const b = random(1, 8);
      switch (challenge) {
        case 0: return problem('Bär till utflykten', `Mira lägger ${a} bär i utflyktskorgen. Lo lägger i ${b} bär till. Hur många bär finns nu i korgen?`, a + b,
          'Du kan först fylla upp till närmaste tiotal och sedan lägga till resten.', `${a} + ${b} = ${a + b}. Så många bär finns i korgen.`, 'Addition till 20');
        case 1: return problem('Bygg en koja', `Du har ${a + b} plankor och använder ${b} av dem till en koja. Hur många plankor har du kvar?`, a,
          'Ta bort en del i taget. Använd tio som en hållplats om det hjälper.', `${a + b} − ${b} = ${a} plankor kvar.`, 'Subtraktion till 20');
        case 2: return problem('Den tomma korgen', `Två korgar innehåller tillsammans ${a + b} svampar. I den ena finns ${a} svampar. Hur många svampar finns i den andra korgen?`, b,
          'Räkna skillnaden mellan antalet du ser och antalet tillsammans.', `Det saknade talet är ${a + b} − ${a} = ${b}. Kontroll: ${a} + ${b} = ${a + b}.`, 'Saknat tal');
        case 3: return problem('Ekorrens förråd', `En ekorre har ${a} nötter. Den hittar ${b} till och äter 3 nötter. Hur många nötter har den kvar?`, a + b - 3,
          'Ta först reda på hur många nötter ekorren har efter fyndet. Ta sedan bort de uppätna.', `Först ${a} + ${b} = ${a + b}. Sedan ${a + b} − 3 = ${a + b - 3} nötter.`, 'Räknesaga');
        case 4: return problem('Vem hade flest?', `Lo har ${a + b} löv och Mira har ${b} löv. Hur många fler löv har Lo än Mira?`, a,
          'Frågan gäller skillnaden, inte hur många de har tillsammans.', `Skillnaden är ${a + b} − ${b} = ${a} löv.`, 'Skillnad');
        default: return problem('Bär före mellanmålet', `Du äter ${b} bär från din korg. Nu finns ${a} bär kvar. Hur många bär fanns i korgen innan du åt?`, a + b,
          'Gå baklänges: att ta bort kan göras ogjort genom att lägga tillbaka.', `Lägg tillbaka ${b}: ${a} + ${b} = ${a + b}. Kontroll: ${a + b} − ${b} = ${a}.`, 'Tänka baklänges');
      }
    }
    case 2: {
      const a = random(21, 59);
      const b = random(11, 39);
      const groups = random(2, 5);
      const size = random(2, 6);
      switch (challenge) {
        case 0: return problem('Stenförrådet', `I förrådet finns ${a} stenar. Du kommer dit med ${b} stenar till. Hur många stenar finns nu i förrådet?`, a + b,
          'Lägg ihop tiotalen för sig och entalen för sig.', `${a} + ${b} = ${Math.floor(a / 10) * 10 + Math.floor(b / 10) * 10} + ${a % 10 + b % 10} = ${a + b}.`, 'Addition till 100');
        case 1: return problem('Reparera bron', `Du har ${a + b} stenar och använder ${b} av dem för att laga bron. Hur många stenar har du kvar?`, a,
          'Dela upp talet du tar bort i tiotal och ental.', `${a + b} − ${Math.floor(b / 10) * 10} = ${a + b % 10}. Ta sedan bort ${b % 10}, så återstår ${a}.`, 'Subtraktion till 100');
        case 2: return problem('Lika stora högar', `Det finns ${groups} högar med ${size} stenar i varje hög. Hur många stenar finns det sammanlagt?`, groups * size,
          'Räkna en hög i taget. Lägg till lika många varje gång.', `${groups} lika högar med ${size} stenar är ${groups} × ${size} = ${groups * size} stenar.`, 'Upprepad addition');
        case 3: return problem('Rader av block', `Du bygger ${groups} rader med ${size} block i varje rad. Hur många block behöver du sammanlagt?`, groups * size,
          'Multiplikation är ett kort sätt att skriva samma addition flera gånger.', `${groups} × ${size} betyder ${groups} grupper med ${size}. Det blir ${groups * size} block.`, 'Multiplikation');
        case 4: return problem('Hela hundra', `Till ett torn behövs 100 stenar. Du har samlat ${a} stenar. Hur många fler stenar behöver du?`, 100 - a,
          'Räkna först till nästa tiotal och sedan vidare till hundra.', `Det som fattas är 100 − ${a} = ${100 - a}. Kontroll: ${a} + ${100 - a} = 100.`, 'Komplettera till 100');
        default: return problem('Spår vid berget', `Här finns ${groups} hönor och några kaniner. Tillsammans har de ${groups * 2 + size * 4} ben. Hur många kaniner finns här?`, size,
          'En höna har 2 ben och en kanin 4. Räkna först bort alla hönornas ben. Gruppera resten fyra och fyra.', `Hönorna har ${groups} × 2 = ${groups * 2} ben. Då återstår ${size * 4} ben. ${size * 4} ÷ 4 = ${size} kaniner.`, 'Klurig räknesaga');
      }
    }
    case 3: {
      const a = random(2, 10);
      const b = random(2, 10);
      switch (challenge) {
        case 0: return problem('Packa dadlar', `Du packar ${a} lådor med ${b} dadlar i varje låda. Hur många dadlar finns i lådorna tillsammans?`, a * b,
          'Dela gärna upp en faktor: fem grupper och resten kan vara lättare att räkna.', `${a} grupper med ${b} dadlar ger ${a} × ${b} = ${a * b}.`, 'Multiplikationstabeller');
        case 1: return problem('Två lika sidor', `En stig har ${a} lyktor på var och en av sina två sidor. Hur många lyktor finns längs stigen totalt?`, a * 2,
          'Två gånger ett tal är samma sak som talet plus sig självt.', `2 × ${a} = ${a} + ${a} = ${a * 2} lyktor.`, 'Tvåans tabell');
        case 2: return problem('Marknadens hyllor', `Det finns ${a} hyllor med 5 krukor på varje hylla. Hur många krukor finns där sammanlagt?`, a * 5,
          'Räkna i femsteg eller ta hälften av tio gånger antalet hyllor.', `${a} × 5 = ${a * 5} krukor.`, 'Femmans tabell');
        case 3: return problem('Rutiga mattan', `Mattan har ${a} rader med ${b} rutor i varje rad. Hur många rutor har hela mattan?`, a * b,
          'Rader gånger rutor per rad ger hela antalet. Du kan också byta plats på faktorerna.', `${a} × ${b} = ${b} × ${a} = ${a * b} rutor.`, 'Multiplikation i rader');
        case 4: return problem('Den saknade lådan', `Du har ${a * b} pärlor och lägger ${a} pärlor i varje låda. Hur många lådor behöver du?`, b,
          'Gå igenom multiplarna av antalet pärlor i en låda tills du når hela antalet.', `${a} × ${b} = ${a * b}. Det behövs ${b} lådor.`, 'Saknad faktor');
        default: return problem('Handlarens gåta', `Jag har ${a} påsar med lika många pärlor i varje och 3 lösa pärlor. Totalt har jag ${a * b + 3} pärlor. Hur många finns i en påse?`, b,
          'Börja med att ta bort de lösa pärlorna. Vilket tal gånger antalet påsar ger resten?', `Utan de lösa pärlorna finns ${a * b + 3} − 3 = ${a * b}. Eftersom ${a} × ${b} = ${a * b} har varje påse ${b} pärlor.`, 'Multiplikationsgåta');
      }
    }
    case 4: {
      const groups = random(2, 9);
      const size = random(2, 10);
      const total = groups * size;
      switch (challenge) {
        case 0: return problem('Dela kristaller', `Du delar ${total} kristaller lika mellan ${groups} vänner. Hur många kristaller får var och en?`, size,
          'Tänk på multiplikation: antal vänner gånger hur många var och en får ska bli hela antalet.', `${groups} × ${size} = ${total}, så ${total} ÷ ${groups} = ${size} kristaller var.`, 'Division');
        case 1: return problem('Fyll kistorna', `Du har ${total} kristaller och lägger ${size} kristaller i varje kista. Hur många kistor behöver du?`, groups,
          'Räkna hur många grupper av samma storlek du kan göra av hela antalet.', `${total} ÷ ${size} = ${groups}. Det behövs ${groups} kistor.`, 'Lika stora grupper');
        case 2: return problem('Ljus i tunneln', `Du fördelar ${total} lyktor jämnt i ${groups} tunnlar. Hur många lyktor får varje tunnel?`, size,
          'Dela ut en lykta i taget till varje tunnel, eller använd en multiplikationstabell.', `${total} ÷ ${groups} = ${size} lyktor i varje tunnel.`, 'Likadelning');
        case 3: return problem('Hemligt antal', `Några kristaller delas lika mellan ${groups} barn. Varje barn får ${size} kristaller. Hur många kristaller fanns från början?`, total,
          'Gör delningen baklänges. Lägg ihop barnens lika stora delar.', `${groups} barn får ${size} var: ${groups} × ${size} = ${total} kristaller från början.`, 'Division baklänges');
        case 4: return problem('Hälften till var och en', `Två vänner delar lika på ${size * 2} stenar. Hur många stenar får varje vän?`, size,
          'Dela stenarna i två lika stora högar.', `${size * 2} ÷ 2 = ${size}. Varje vän får ${size} stenar.`, 'Hälften');
        default: return problem('Två expeditioner', `Du fördelar ${total} kristaller lika mellan ${groups} lag. Två lag slår ihop sina kristaller. Hur många kristaller har de två lagen tillsammans?`, size * 2,
          'Ta först reda på hur många ett lag får. Räkna sedan ihop två sådana delar.', `Ett lag får ${total} ÷ ${groups} = ${size}. Två lag har ${size} × 2 = ${size * 2} kristaller.`, 'Division i två steg');
      }
    }
    case 5: {
      const quarter = random(3, 12);
      const whole = quarter * 4;
      switch (challenge) {
        case 0: return problem('Dela vinteräpplen', `Hälften av ${whole} äpplen läggs i förrådet. Hur många äpplen läggs där?`, whole / 2,
          'Hälften betyder att dela hela antalet i två lika stora delar.', `${whole} ÷ 2 = ${whole / 2}. Hälften är ${whole / 2} äpplen.`, 'Bråk av antal');
        case 1: return problem('En fjärdedel', `En fjärdedel av ${whole} snöblock används till en port. Hur många snöblock används till porten?`, quarter,
          'Dela hela antalet i fyra lika stora delar. Du behöver en av delarna.', `${whole} ÷ 4 = ${quarter}. En fjärdedel är ${quarter} block.`, 'Fjärdedelar');
        case 2: return problem('Tre delar av fyra', `Tre fjärdedelar av ${whole} bär blir sylt. Hur många bär används till sylten?`, quarter * 3,
          'Ta först reda på en fjärdedel. Ta sedan tre sådana delar.', `En fjärdedel är ${whole} ÷ 4 = ${quarter}. Tre fjärdedelar är ${quarter} × 3 = ${quarter * 3}.`, 'Bråk av antal');
        case 3: {
          const hour = random(8, 15);
          const start = random(1, 3) * 15;
          const duration = random(2, 5) * 15;
          const end = hour * 60 + start + duration;
          return problem('Vintervandringen', `Du börjar gå klockan ${hour}:${String(start).padStart(2, '0')} och är framme ${Math.floor(end / 60)}:${String(end % 60).padStart(2, '0')}. Hur många minuter går du?`, duration,
            'Räkna framåt i kvartsteg från start till slut. En kvart är 15 minuter och en timme är 60 minuter.', `Mellan klockslagen går ${duration / 15} kvartar. ${duration / 15} × 15 = ${duration} minuter.`, 'Tid');
        }
        case 4: {
          const cost = random(4, 17) * 5;
          return problem('Varm choklad', `Chokladen kostar ${cost} kronor. Du betalar med en hundralapp. Hur många kronor får du tillbaka?`, 100 - cost,
            'Räkna upp från priset till hundra. Skillnaden är din växel.', `100 − ${cost} = ${100 - cost}. Du får ${100 - cost} kr tillbaka.`, 'Pengar');
        }
        default: return problem('Fyll vinterförrådet', `Ett förråd rymmer ${whole} vedträn. Det är halvfullt. Hur många vedträn ska du lägga till för att det ska vara tre fjärdedelar fullt?`, quarter,
          'Skriv hälften som fjärdedelar. Hur många fjärdedelar saknas till tre fjärdedelar?', `Hälften är 2/4. Från 2/4 till 3/4 saknas 1/4. ${whole} ÷ 4 = ${quarter} vedträn behövs.`, 'Bråkresonemang');
      }
    }
    case 6: {
      const a = random(12, 49);
      const b = random(11, 39);
      const length = random(5, 12);
      const width = random(2, 4);
      switch (challenge) {
        case 0: return problem('Svampstigens längd', `Du går ${display(a / 10)} meter från huset till en svamp och sedan ${display(b / 10)} meter vidare till bäcken. Hur lång är hela sträckan i meter?`, (a + b) / 10,
          'Lägg ihop tiondelarna. Tio tiondelar blir en hel meter.', `${a} tiondelar + ${b} tiondelar = ${a + b} tiondelar, alltså ${display((a + b) / 10)} meter.`, 'Decimaltal');
        case 1: return problem('Mät svampstammen', `Stammen är ${display(a / 10)} meter hög. Hur många centimeter är det?`, a * 10,
          'En meter är 100 centimeter. En tiondels meter är 10 centimeter.', `${display(a / 10)} × 100 = ${a * 10}. Stammen är ${a * 10} cm hög.`, 'Längdenheter');
        case 2: return problem('Staket runt odlingen', `En rektangulär odling är ${length} meter lång och ${width} meter bred. Du sätter staket runt hela odlingen utan någon öppning. Hur många meter staket behöver du?`, 2 * (length + width),
          'Omkretsen går runt alla fyra sidor: två långa och två korta.', `2 × (${length} + ${width}) = ${2 * (length + width)} meter staket.`, 'Omkrets');
        case 3: return problem('Plats för odling', `En rektangulär odling är ${length} meter lång och ${width} meter bred. Hur stor är odlingens area i kvadratmeter?`, length * width,
          'Tänk på rader med kvadrater som är en meter på varje sida. Längd gånger bredd ger arean.', `${length} × ${width} = ${length * width} m². Det får plats ${length * width} enmetersrutor.`, 'Area');
        case 4: return problem('Handla svampfrön', `Fröna kostar ${display(a / 10)} kronor. Du betalar 10 kronor. Hur många kronor får du tillbaka?`, (100 - a) / 10,
          'Skriv 10 kronor som 100 tiondelar. Ta bort prisets tiondelar.', `100 − ${a} = ${100 - a} tiondelar. Växeln är ${display((100 - a) / 10)} kr.`, 'Pengar med decimaler');
        default: return problem('Den hemliga sidan', `En rektangulär odlings omkrets är ${2 * (length + width)} meter. Längden är ${length} meter. Hur stor är bredden i meter?`, width,
          'Hälften av omkretsen består av en längd och en bredd. Vad återstår när du tar bort längden?', `Halva omkretsen är ${2 * (length + width)} ÷ 2 = ${length + width}. Bredden är ${length + width} − ${length} = ${width} meter.`, 'Geometrisk gåta');
      }
    }
    default: {
      const a = random(3, 9);
      const b = random(4, 12);
      switch (challenge) {
        case 0: return problem('Bygg himmelsbron', `Du har ${a} lådor med ${b} block i varje låda. Du använder ${b + 2} block till en bro. Hur många block har du kvar?`, a * b - b - 2,
          'Räkna först alla block i lådorna. Ta sedan bort dem som används.', `Först ${a} × ${b} = ${a * b}. Sedan ${a * b} − ${b + 2} = ${a * b - b - 2} block kvar.`, 'Flera räknesätt');
        case 1: return problem('Stjärnornas mönster', `Första kvällen lyser ${a + 1} stjärnor på tornet, andra kvällen ${a + 4}, tredje ${a + 9} och fjärde ${a + 16}. Varje kväll är ökningen 2 stjärnor större än kvällen före. Hur många stjärnor lyser den femte kvällen om mönstret fortsätter?`, a + 25,
          'Räkna skillnaderna mellan talen. Hur mycket större ska nästa skillnad vara?', `Skillnaderna är 3, 5 och 7. Nästa skillnad är 9, så ${a + 16} + 9 = ${a + 25}.`, 'Talmönster');
        case 2: return problem('Rättvist pris', `3 likadana paket frön kostar tillsammans ${a * 3} kronor. Alla paket har samma pris. Hur många kronor kostar 5 paket?`, a * 5,
          'Ta först reda på priset för ett paket. Använd det för att räkna priset för fem.', `Ett paket kostar ${a * 3} ÷ 3 = ${a} kr. Fem kostar ${a} × 5 = ${a * 5} kr.`, 'Proportionalitet');
        case 3: return problem('Energi till tornet', `Du har ${b * 6} energistenar. En tredjedel används i hissen. Sedan används hälften av resten till ljus. Hur många energistenar har du kvar?`, b * 2,
          'Räkna först bort en tredjedel. Dela sedan det som återstår i två lika delar.', `Hissen använder ${b * 6} ÷ 3 = ${b * 2}. Kvar är ${b * 4}. Hälften av det är ${b * 4} ÷ 2 = ${b * 2} stenar.`, 'Bråk i flera steg');
        case 4: return problem('Tre dagars bygge', `Du vill bygga i genomsnitt ${b} block per dag i 3 dagar. Första dagen bygger du ${b - 2} block och andra dagen ${b + 1} block. Hur många block behöver du bygga tredje dagen?`, b + 1,
          'Vilket totalantal behövs för tre dagar? Ta bort det som redan är byggt.', `Målet är 3 × ${b} = ${b * 3} block. Redan byggt: ${b - 2} + ${b + 1} = ${b * 2 - 1}. Det saknas ${b * 3} − ${b * 2 - 1} = ${b + 1}.`, 'Medelvärde');
        default: return problem('Tornets sista gåta', `Två kistor innehåller tillsammans ${2 * b + a} stjärnor. Den stora har ${a} fler än den lilla. Hur många stjärnor har den lilla kistan?`, b,
          'Tänk bort de extra stjärnorna i den stora kistan. Då återstår två lika stora delar.', `Ta bort skillnaden: ${2 * b + a} − ${a} = ${2 * b}. Dela lika: ${2 * b} ÷ 2 = ${b}. Kistorna har ${b} och ${b + a} stjärnor.`, 'Logisk problemlösning');
      }
    }
  }
}

export function checkAnswer(input: string, expected: number): boolean {
  const normalized = input.trim().replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(normalized)) return false;
  const answer = Number(normalized);
  return Number.isFinite(answer) && Number.isFinite(expected) && answer === expected;
}
