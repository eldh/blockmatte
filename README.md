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

## Publicering och CI/CD

GitHub Pages publicerar spelet från `.github/workflows/pages.yml`. Varje push till `master` kör `npm ci`, alla tester och TypeScript-/produktionsbygget. Bara ett godkänt bygge får deployas; vid fel ligger den tidigare publiceringen kvar. Pull requests mot `master` kontrolleras också, men publiceras inte. Workflowen kan även startas manuellt i GitHub Actions.

CI anger `BASE_PATH=/blockmatte/`, så både JavaScript, CSS och favicon fungerar under Pages-projektets sökväg. Lokalt är basadressen `/`. Deploy använder GitHubs tillfälliga Pages-token, utan egna deploynycklar.

## Spela

- Världen fyller webbläsarfönstret. Gå med **WASD**, **piltangenter**, **klick eller ett kort tryck i världen**, eller mobilens pilknappar. Figuren hittar vägen runt hinder och över broar. En svepning eller ett avbrutet tryck startar ingen ny gångväg.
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

48 uppdragsmallar med varierande tal. Alla uppgifter är fristående textproblem: spelaren väljer själv räknesätt och matteuppställning, utan ett färdigt räkneuttryck i frågan. Frivilliga ledtrådar hjälper vidare, och efter rätt svar visas en förklaring av uträkningen. Varje område innehåller ett klurigare resonemangsproblem. Ordningen går från lågstadiet till mellanstadiet; ingen påstådd automatisk bedömning av barnets skolnivå.

## Sparning och teknik

Framsteg, slumpfrö, träningsrundor, valt område, ljudinställning och utseende sparas i `localStorage` under `blockmatte-save-v1`. Äldre sparningar läses utan att förlora framsteg. Ingen data skickas till någon spelserver. Sparningen gäller bara aktuell webbläsare och adress; lokal utveckling och den publicerade sidan har separata sparningar. Rensad webbplatsdata tar bort framstegen. Om lagring är blockerad fortsätter spelet i minnet och visar att sparning inte fungerar.

- `src/layouts.ts`: åtta områdeslayouter; samma terrängdefinition används för grafik, vatten, broar och framkomlighet.
- `src/world.ts`: ortografisk top-down-värld, instansritade block, kollisionskontroll, klickvägar, hopp, automatiska kristaller och mjukt följande kamera.
- `src/interface.ts`: WebGL-renderat gränssnitt med pekstyrning och scrollbara menyer. Text och paneler rasteriseras till en textur enbart när de ändras och komponeras med världen i WebGL.
- `src/math.ts`: deterministiska uppgifter, ledtrådar, förklaringar och strikt svarstolkning.
- `src/answer.ts`: inmatning och redigering från spelets siffertangentbord.
- `src/progress.ts`: områden, upplåsning, belöningar och validerad sparning. Befintliga sparningar fungerar även efter uppdateringen.
- `src/main.ts`: kopplingen mellan värld, gränssnitt, matematik och progression.
- `src/style.css`: endast helskärmsyta, osynliga tillgänglighetskontroller och felmeddelande när WebGL saknas.

Block med samma material ritas i instanser. Skuggorna beräknas vid områdesbyte, pixelkvoten begränsas till 2 och rendering pausas när en meny är öppen eller fliken är dold. Menyer ritas om vid inmatning, inte kontinuerligt. Ett osynligt HTML-inmatningsfält hanterar datorns tangentbord; på touch används WebGL-knappar och ett skrivskyddat fält utan systemtangentbord. Semantiska kontroller stöder tangentbord/skärmläsare; allt synligt i spelet ligger i WebGL-canvasen.

Blockmatte är ett fristående spel, inte en officiell Minecraft-produkt och inte kopplat till Mojang eller Microsoft.
