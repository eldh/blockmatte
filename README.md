# Blockmatte

Ett svenskt matteäventyr i en originalritad, Minecraft-inspirerad blockvärld. Byggt med TypeScript, Vite och Three.js/WebGL. Ingen backend, inloggning, reklam eller köp.

Spela: **https://eldh.github.io/blockmatte/** · Källkod: https://github.com/eldh/blockmatte

## Kör lokalt

Kräver Node.js 22.12+ eller 24+.

```sh
npm install
npm run dev
```

Öppna adressen som Vite skriver ut, normalt `http://localhost:5173`.

```sh
npm test        # Matematik, svarstolkning, progression och sparning
npm run build   # TypeScript-kontroll och produktionsbygge till dist/
npm run preview # Prova produktionsbygget lokalt
```

`dist/` kan publiceras på en statisk webbserver. En modern webbläsare med WebGL 2 behövs. Hela spelbilden, inklusive menyer, knappar och matteuppgifter, renderas i WebGL. Inga externa typsnitt eller bildresurser hämtas. Om WebGL saknas visas ett felmeddelande; sparade framsteg påverkas inte.

## Installera som app

- **iPad/iPhone:** öppna spelet i Safari, välj **Dela → Lägg till på hemskärmen** och öppna det från den nya ikonen.
- **Android:** välj **Installera app** eller **Lägg till på startskärmen** i webbläsarens meny.
- **Dator:** använd installationsikonen i adressfältet eller webbläsarens **Installera Blockmatte**-meny när den finns.

Öppna spelet med internet först och låt det ladda klart. Appen cachar sedan hela spelet, inklusive ikoner, och kan starta och spara framsteg offline. Ljudet skapas lokalt och kräver ingen nedladdning. Webbläsaren kan rensa offlinefiler vid platsbrist; öppna då spelet med nät igen.

Uppdateringar hämtas i bakgrunden men avbryter aldrig en pågående runda. Stäng alla öppna Blockmatte-fönster och flikar och öppna appen igen för att använda en nedladdad uppdatering. Framstegen ligger kvar. Installation, cache och sparning följer den aktuella webbläsaren/profilen; en annan webbläsare har separat sparning.

Appmanifestet och service workern genereras av `vite-plugin-pwa` för produktionsbyggen, inte utvecklingsservern. Appens ID, startsida och scope följer `BASE_PATH`, så den inte krockar med andra appar på samma GitHub Pages-domän. Ikonerna finns i `public/icons/`: redigerbart SVG-original, PNG i 192/512 px, en maskbar 512-px-ikon med motivet inom säkerhetsytan och en 180-px Apple touch-ikon.

Kontrollera produktionsversionen i Chromium:

```sh
npx playwright install chromium
BASE_PATH=/blockmatte/ npm run build
npm run test:browser
```

Webbläsartesterna kontrollerar appens identitet/installationskrav, start och kristallösning offline, touchkontrollernas mellanrum samt att både en första områdesfinal och en träningsfinal kan firas och lämnas direkt med Enter utan att förlora framsteg. Kameratester använder den riktiga WebGL-världen i en isolerad testvy: svep, fjädring, synlig figur, avbrutna gester, skärmrotation och tryck-för-att-gå kontrolleras i stående och liggande format. Testkommandot startar automatiskt produktionsservern på 4181 och Vite för testvyn på 4182; testvyn ingår inte i publiceringen.

## Publicering och CI/CD

GitHub Pages publicerar spelet från `.github/workflows/pages.yml`. Varje push till `master` kör `npm ci`, enhetstester, TypeScript-/produktionsbygge och Chromium-tester av PWA/offline och touchkontroller. Bara ett godkänt bygge får deployas; vid fel ligger den tidigare publiceringen kvar. Pull requests mot `master` kontrolleras också, men publiceras inte. Workflowen kan även startas manuellt i GitHub Actions.

CI anger `BASE_PATH=/blockmatte/`, så både JavaScript, CSS och favicon fungerar under Pages-projektets sökväg. Lokalt är basadressen `/`. Deploy använder GitHubs tillfälliga Pages-token, utan egna deploynycklar.

## Spela

- Världen fyller webbläsarfönstret. Gå med **WASD**, **piltangenter**, **klick eller ett kort tryck i världen**, eller mobilens pilknappar. Figuren hittar vägen runt hinder och över broar.
- **Svep över marken på pekskärm** för att dra vyn utan att flytta figuren. Kanterna ger elastiskt motstånd och fjädrar tillbaka när du släpper. Hela figuren hålls i bild, även med utrymme för hopp. Vyn stannar där du tittade tills du går eller hoppar, då följer kameran figuren igen. Ett svep som vänder tillbaka till startpunkten eller avbryts blir aldrig ett gå-tryck.
- Pilarna har en skyddad yta även i mellanrummen och en bit runtomkring. Ett tryck där startar inte en gångväg i världen.
- Gå fram till en kristall, så öppnas matteuppgiften automatiskt. Ingen E-tangent behövs. Stänger du en olöst uppgift behöver du gå bort från kristallen och tillbaka för att öppna den igen.
- Hoppa med **mellanslag** eller **Hoppa**. Du kan gå och hoppa samtidigt, men kan inte dubbelhoppa eller hoppa genom vatten och fasta hinder.
- Varje område har sex kristaller. Rätta svar öppnar nästa område och låser upp ett nytt utseende. På belöningsskärmen går **Enter** till **Nästa plats** (eller **Utforska** när hela spelet är klart). Res också vidare via portalen eller världskartan.
- När en plats är klar: välj den på **Karta**, öppna kartan igen och välj **Spela området igen**. Du får sex nya frågor på samma nivå. Träningsrundans kristaller sparas separat; upplåsta platser och kläder försvinner aldrig. Du kan också starta om direkt från belöningsrutan.
- Håll utkik efter tre små hemligheter nära starten: ett dansande får, en svamp som hoppar med dig och en konfettistjärna. De är bara för skojs skull och påverkar inte matteframstegen.
- Områdena har olika placeringar av stigar, vattendrag, broar och kristaller. De är större än skärmen och kameran följer spelaren på både dator och mobil.
- **Kläder** byter utseende. **Karta** låter dig återbesöka upplåsta områden. **Escape** stänger en meny eller uppgift.
- Fel svar kostar inget. Ledtrådar finns alltid, och rätta svar förklaras. Ingen tidspress eller förlorade liv.
- **Öva matte** ger nya övningar på det aktuella områdets nivå utan att påverka kristallerna.
- Decimalsvar kan skrivas med komma eller punkt. Skriv endast talet, utan enhet. Tryck **Enter** eller **Kolla svaret**. På iPad och andra pekskärmar finns ett inbyggt siffertangentbord med komma, sudda och rensa. Systemtangentbordet öppnas inte. Frågan kan scrollas medan sifferknapparna ligger kvar, även i liggande mobilvy.
- **Ljud på/av** styr både effekter och ett eget, lugnt ljudlandskap med glesa pianoliknande toner, mjuka ackord och svagt vindbrus. Musiken startar efter första interaktionen och pausas när appen ligger i bakgrunden. Ingen musik eller inspelning från Minecraft används.
- **Fira dina framsteg:** rätta svar får en liten animerad blockmaskot, en områdesspecifik ljudsignatur och konfetti när du återvänder till världen. Förklaringen visas före belöningen och du kan fortsätta direkt.
- **Sex kristaller blir en fest:** varje område har ett eget finalnummer och kartan visar vad som väntar. Fårdisco, kycklingbalett, morotsraketer, kaktusdans, kristallkarusell, pingvinparty, studssvampar och en konfettidrake följs av krabbkonga, banandans, vulkanpopcorn, robotbal, månkaninernas teparty och en enhörningsrevy. Även en avslutad träningsrunda får en fest, utan att låsa upp samma belöningar igen.
- Firandet kräver inga snabba svar eller felfria sviter. Systeminställningen **Minska rörelse** visar stilla maskoter i stället för animationer och stänger av segerkonfettin i världen.

| Område | Matematik |
| --- | --- |
| Ängsmarken | Addition, subtraktion, dubbelt, saknade tal och mönster till 20 |
| Björkskogen | Plus, minus, saknade tal och räknesagor till 20 |
| Stenbergen | Tal till 100, upprepad addition och första multiplikationen |
| Ökenbyn | Multiplikationstabeller och saknade faktorer |
| Kristallgrottan | Division, likadelning och problem i två steg |
| Snöriket | Bråk av antal, tid och pengar |
| Svampöarna | Decimaltal, längdenheter, omkrets och area |
| Himmelstornet | Talmönster, proportionalitet, medelvärde och flerstegsproblem |
| Korallkusten | Bråk, volymenheter och fördelning i flera steg |
| Djungeltemplet | Procent, rabatter och kartskala |
| Vulkanön | Rektangel- och triangelarea, volym och sammansatta ytor |
| Robotstaden | Talmaskiner, växande mönster och omvända beräkningar |
| Månbasen | Tid, sträcka, hastighet och resor med flera etapper |
| Regnbågsslottet | Kombinationer, handskakningar, hela förpackningar och kluriga slutsatser |

84 uppdragsmallar med varierande tal i 14 världar. Alla uppgifter är fristående textproblem: spelaren väljer själv räknesätt och matteuppställning, utan ett färdigt räkneuttryck i frågan. Frivilliga ledtrådar hjälper vidare, och efter rätt svar visas en förklaring av uträkningen. Varje område innehåller ett klurigare resonemangsproblem. Ordningen går från lågstadiet till mellanstadiet; ingen påstådd automatisk bedömning av barnets skolnivå.

## Sparning och teknik

Framsteg, slumpfrö, träningsrundor, valt område, ljudinställning och utseende sparas i `localStorage` under `blockmatte-save-v1`. Äldre sparningar från åtta världar utökas automatiskt till fjorton utan att förlora framsteg eller pågående träningsrundor. Har du redan klarat Himmelstornet kan du fortsätta till Korallkusten via kartan. Ingen data skickas till någon spelserver. Sparningen gäller bara aktuell webbläsare och adress; lokal utveckling och den publicerade sidan har separata sparningar. Rensad webbplatsdata tar bort framstegen. Om lagring är blockerad fortsätter spelet i minnet och visar att sparning inte fungerar.

- `src/regions.ts`: gemensam katalog för världar, kläder, färger och uppdragsantal.
- `src/layouts.ts`: fjorton områdeslayouter; samma terrängdefinition används för grafik, vatten, broar och framkomlighet.
- `src/world.ts`: ortografisk top-down-värld, instansritade block, kollisionskontroll, klickvägar, hopp, automatiska kristaller och mjukt följande kamera.
- `src/camera-pan.ts`: begränsningar som prioriterar figurens synlighet och mjukt, begränsat motstånd vid dragning.
- `src/interface.ts`: WebGL-renderat gränssnitt med pekstyrning och scrollbara menyer. Text och paneler rasteriseras till en textur enbart när de ändras och komponeras med världen i WebGL.
- `src/festival-stage.ts`: fjorton originalbyggda blockmaskotar i en separat, klippt WebGL-scen; områdets maskotar skapas först när de behövs, med återanvända resurser och tidsbegränsade animationer.
- `src/festivals.ts`: områdenas festnamn, försmak och uppmuntran.
- `src/math.ts`: deterministiska uppgifter, ledtrådar, förklaringar och strikt svarstolkning.
- `src/answer.ts`: inmatning och redigering från spelets siffertangentbord.
- `src/soundscape.ts`: procedurgenererad originalmusik och effekter via en gemensam Web Audio-graf, med tyst start och bakgrundspaus.
- `src/progress.ts`: upplåsning, belöningar, validerad sparning och migration från åtta till fjorton världar.
- `src/main.ts`: kopplingen mellan värld, gränssnitt, matematik och progression.
- `src/style.css`: endast helskärmsyta, osynliga tillgänglighetskontroller och felmeddelande när WebGL saknas.

Block med samma material ritas i instanser. Skuggorna beräknas vid områdesbyte och pixelkvoten begränsas till 2. Världssimuleringen pausas i menyer, och all rendering pausas när fliken är dold. Menytexturen ritas om vid inmatning, inte per animationsbild. Belöningsscenen animeras separat i högst 2,5 sekunder efter ett svar och 4 sekunder vid en final, sedan stannar även dess renderloop. Segerkonfettin i världen använder högst 64 återanvända instanser. Ett osynligt HTML-inmatningsfält hanterar datorns tangentbord; på touch används WebGL-knappar och ett skrivskyddat fält utan systemtangentbord. Semantiska kontroller stöder tangentbord/skärmläsare; allt synligt i spelet ligger i WebGL-canvasen.

Blockmatte är ett fristående spel, inte en officiell Minecraft-produkt och inte kopplat till Mojang eller Microsoft.
