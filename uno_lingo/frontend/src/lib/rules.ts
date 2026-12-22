/**
 * Grammar rules, one short page each: found through the dictionary search, and linked from the
 * grammar terms in questions. Written for learners: plain Dutch, few terms, many examples.
 * **bold** marks what the rule is about.
 */
export interface Block {
  /** A short heading above the block, optional. */
  head?: string
  text?: string
  /** Rows of a small two- or three-column table. */
  table?: string[][]
  examples?: string[]
}

export interface Rule {
  id: string
  title: string
  /** One line under the title and in search results. */
  summary: string
  /** Extra search words besides the title. */
  keywords: string[]
  blocks: Block[]
  related: string[]
}

export const rules: Rule[] = [
  {
    id: 'de-het',
    title: 'De of het',
    summary: 'Welk lidwoord hoort bij een woord.',
    keywords: ['lidwoord', 'lidwoorden', 'de', 'het', 'een', 'artikel'],
    blocks: [
      { text: 'Bijna elk zelfstandig naamwoord heeft **de** of **het**. Ongeveer twee derde van de woorden heeft de. Er is geen vaste regel, dus leer het lidwoord altijd mee met het woord.' },
      { head: 'Altijd de', text: 'Alle meervouden, en woorden voor mensen en dieren met een duidelijk geslacht.', examples: ['**de** huizen, **de** kinderen', '**de** man, **de** vrouw, **de** hengst'] },
      { head: 'Meestal de', text: 'Woorden op -ing, -heid, -nis, -ij, -te, -schap (als toestand) en de meeste woorden op -e.', examples: ['**de** woning, **de** waarheid, **de** gedachte'] },
      { head: 'Altijd het', text: 'Verkleinwoorden, en een werkwoord dat je als zelfstandig naamwoord gebruikt.', examples: ['**het** huisje, **het** meisje', '**het** eten, **het** lopen'] },
      { head: 'Meestal het', text: 'Woorden op -isme, -ment, -sel, -um, en de meeste woorden die met ge-, be- of ver- beginnen en niet op -e eindigen.', examples: ['**het** toerisme, **het** document, **het** gebouw, **het** verhaal'] },
      { head: 'Een', text: 'Een is het lidwoord als het om één ding gaat dat nog niet bekend is. Een past bij de én bij het woorden.', examples: ['**een** fiets, **een** huis'] },
    ],
    related: ['meervoud', 'verkleinwoord', 'bijvoeglijk'],
  },
  {
    id: 'meervoud',
    title: 'Meervoud',
    summary: 'Meer dan één: meestal -en of -s erachter.',
    keywords: ['meervoud', 'meervouden', 'plural', '-en', '-s'],
    blocks: [
      { head: '-en', text: 'De meeste woorden krijgen **-en**.', examples: ['boek → boek**en**', 'stoel → stoel**en**'] },
      { head: '-s', text: 'Woorden op -el, -em, -en, -er, -je en de meeste woorden op -e krijgen **-s**.', examples: ['tafel → tafel**s**', 'vader → vader**s**', 'meisje → meisje**s**'] },
      { head: "'s", text: "Woorden op a, i, o, u of y krijgen **'s**, zodat de klank lang blijft.", examples: ["auto → auto**'s**", "menu → menu**'s**"] },
      { head: 'Spelling', text: 'Een lange klinker in een gesloten lettergreep wordt enkel geschreven; een korte klinker krijgt een dubbele medeklinker. F wordt vaak v, s wordt vaak z.', examples: ['boom → bomen', 'bed → be**dd**en', 'brief → brie**v**en', 'huis → hui**z**en'] },
      { head: 'Twee vormen', text: 'Bij woorden op -e zijn vaak -s en -n allebei goed.', examples: ['gedachte → gedachte**s** of gedachte**n**'] },
      { head: 'Onregelmatig', examples: ['kind → kind**eren**', 'ei → ei**eren**', 'stad → st**e**den', 'schip → sch**e**pen'] },
    ],
    related: ['de-het', 'verkleinwoord', 'spelling'],
  },
  {
    id: 'verkleinwoord',
    title: 'Verkleinwoord',
    summary: 'Iets kleins of liefs: -je, -tje, -pje, -etje.',
    keywords: ['verkleinwoord', 'verkleinwoorden', 'diminutief', '-je', '-tje'],
    blocks: [
      { text: 'Met een verkleinwoord maak je iets klein, lief of minder belangrijk. Een verkleinwoord heeft altijd **het**, en het meervoud krijgt **-s**.', examples: ['het huis**je**, de huisje**s**'] },
      {
        table: [
          ['-je', 'na de meeste medeklinkers', 'boek → boek**je**'],
          ['-tje', 'na een lange klinker, -el, -en, -er, l, n, r, w', 'stoel → stoel**tje**, vrouw → vrouw**tje**'],
          ['-pje', 'na -m', 'boom → boom**pje**'],
          ['-etje', 'na een korte klinker + l, m, n, r, ng', 'bal → ball**etje**, ring → ring**etje**'],
        ],
      },
      { text: 'Soms is het verkleinwoord een eigen woord geworden.', examples: ['het meis**je**, het broodje, het koekje'] },
    ],
    related: ['de-het', 'meervoud'],
  },
  {
    id: 'tegenwoordige-tijd',
    title: 'Tegenwoordige tijd',
    summary: 'Wat nu gebeurt of altijd zo is: ik werk, hij werkt.',
    keywords: ['tegenwoordige tijd', 'ott', 'presens', 'vervoegen', 'vervoeging', 'stam', 'persoonsvorm'],
    blocks: [
      { text: 'Je begint met de **stam**: het hele werkwoord zonder -en. Daarna komt er soms een -t bij.' },
      {
        table: [
          ['ik', 'stam', 'ik **werk**'],
          ['jij, u', 'stam + t', 'jij **werkt**'],
          ['hij, zij, het', 'stam + t', 'zij **werkt**'],
          ['wij, jullie, zij', 'hele werkwoord', 'wij **werken**'],
        ],
      },
      { head: 'Jij achter het werkwoord', text: 'Staat jij of je achter het werkwoord, dan valt de -t weg. Bij hij en u niet.', examples: ['**Werk** jij thuis?', 'Morgen **ga** je naar school.'] },
      { head: 'Geen dubbele t', text: 'Eindigt de stam al op een t, dan komt er geen tweede t bij.', examples: ['zitten → ik zit, hij **zit**'] },
      { head: 'Onregelmatig', examples: ['zijn: ik ben, jij bent, hij is, wij zijn', 'hebben: ik heb, jij hebt, hij heeft, wij hebben', 'kunnen: ik kan, jij kunt (kan), wij kunnen'] },
    ],
    related: ['spelling', 'verleden-tijd', 'woordvolgorde'],
  },
  {
    id: 'spelling',
    title: 'Spelling van de stam',
    summary: 'Waarom lopen ik loop wordt, en zitten ik zit.',
    keywords: ['stam', 'spelling', 'klinker', 'lange klinker', 'korte klinker', 'f v', 's z'],
    blocks: [
      { text: 'De stam is het werkwoord zonder -en. Daarna pas je de spelling aan, zodat de klank gelijk blijft.' },
      { head: 'Lange klinker', text: 'Een lange klinker wordt dubbel geschreven als er een medeklinker achter komt.', examples: ['lopen → ik **loop**', 'maken → ik **maak**'] },
      { head: 'Dubbele medeklinker', text: 'Twee dezelfde medeklinkers aan het eind worden één.', examples: ['zitten → ik **zit**', 'bakken → ik **bak**'] },
      { head: 'Geen v of z aan het eind', text: 'Een Nederlands woord eindigt niet op v of z: die worden f en s.', examples: ['leven → ik **leef**', 'reizen → ik **reis**'] },
    ],
    related: ['tegenwoordige-tijd', 'verleden-tijd', 'meervoud'],
  },
  {
    id: 'verleden-tijd',
    title: 'Verleden tijd',
    summary: "Wat voorbij is: -te of -de ('t kofschip), of een andere klinker.",
    keywords: ['verleden tijd', 'ovt', 'imperfectum', 'kofschip', "'t kofschip", 'sterke werkwoorden', 'zwakke werkwoorden', 'onregelmatige werkwoorden'],
    blocks: [
      { head: 'Regelmatig', text: "Stam + **-te** (meervoud -ten) als de stam eindigt op een letter uit **'t kofschip**: t, k, f, s, ch, p. Anders stam + **-de** (meervoud -den). Kijk naar het hele werkwoord: bij leven en reizen telt de v en de z, dus -de.", examples: ['werken → ik werk**te**, wij werk**ten**', 'wonen → ik woon**de**, wij woon**den**', 'leven → ik leef**de**', 'reizen → ik reis**de**'] },
      { head: 'Onregelmatig (sterk)', text: 'Veel gewone werkwoorden veranderen van klinker. Die moet je uit je hoofd leren; Uno Lingo oefent ze per woord.', examples: ['lopen → ik **liep**, wij **liepen**', 'zijn → ik **was**, wij **waren**', 'hebben → ik **had**', 'gaan → ik **ging**', 'zien → ik **zag**'] },
      { head: 'Twee vormen', text: 'Een paar werkwoorden hebben twee goede vormen.', examples: ['vragen → ik **vroeg** of **vraagde**', 'zeggen → ik **zei** of **zegde**'] },
    ],
    related: ['tegenwoordige-tijd', 'voltooide-tijd', 'spelling'],
  },
  {
    id: 'voltooide-tijd',
    title: 'Voltooide tijd',
    summary: 'Hebben of zijn met een voltooid deelwoord: ik heb gewerkt.',
    keywords: ['voltooid deelwoord', 'voltooide tijd', 'vtt', 'perfectum', 'deelwoord', 'hebben of zijn', 'ge-'],
    blocks: [
      { text: 'Over iets wat gebeurd is, praat je meestal met **hebben** of **zijn** en een **voltooid deelwoord** aan het eind van de zin.', examples: ['Ik **heb** gisteren hard **gewerkt**.', 'Zij **is** naar huis **gegaan**.'] },
      { head: 'Het deelwoord maken', text: "Regelmatig: **ge** + stam + **t** of **d** ('t kofschip, net als bij de verleden tijd). Onregelmatig: vaak op -en.", examples: ['werken → **ge**werk**t**', 'wonen → **ge**woon**d**', 'lopen → **ge**lop**en**', 'zijn → **ge**weest'] },
      { head: 'Geen ge-', text: 'Begint het werkwoord met be-, ge-, her-, ont- of ver-, dan komt er geen ge- bij.', examples: ['betalen → **betaald**', 'vertellen → **verteld**'] },
      { head: 'Hebben of zijn', text: 'Meestal hebben. **Zijn** bij beweging naar een plek en bij verandering, en bij zijn, worden en blijven.', examples: ['Ik **heb** gelopen. (geen doel)', 'Ik **ben** naar huis gelopen. (doel)', 'Hij **is** groot geworden.'] },
    ],
    related: ['verleden-tijd', 'scheidbare-werkwoorden', 'woordvolgorde'],
  },
  {
    id: 'toekomst',
    title: 'Toekomst',
    summary: 'Over later: de tegenwoordige tijd, gaan of zullen.',
    keywords: ['toekomst', 'toekomende tijd', 'zullen', 'gaan', 'futurum', 'later'],
    blocks: [
      { text: 'Vaak gebruik je gewoon de tegenwoordige tijd met een tijdwoord.', examples: ['Morgen **werk** ik thuis.'] },
      { head: 'Gaan', text: 'Gaan + het hele werkwoord: voor een plan.', examples: ['Ik **ga** vanavond **koken**.'] },
      { head: 'Zullen', text: 'Zullen + het hele werkwoord: voor een belofte, een voorspelling of een voorstel.', examples: ['Ik **zal** je morgen **bellen**.', '**Zullen** we gaan?'] },
    ],
    related: ['tegenwoordige-tijd', 'modale-werkwoorden'],
  },
  {
    id: 'gebiedende-wijs',
    title: 'Gebiedende wijs',
    summary: 'Een opdracht of verzoek: de stam van het werkwoord.',
    keywords: ['gebiedende wijs', 'imperatief', 'opdracht', 'bevel'],
    blocks: [
      { text: 'Voor een opdracht gebruik je de **stam**, vooraan in de zin, zonder ik of jij.', examples: ['**Kom** binnen!', '**Doe** de deur dicht.'] },
      { text: 'Beleefder: met even, maar of alsjeblieft, of met een vraag.', examples: ['**Kijk** even hier.', '**Wil** je de deur dichtdoen?'] },
      { head: 'Zijn', examples: ['**Wees** voorzichtig!'] },
    ],
    related: ['tegenwoordige-tijd'],
  },
  {
    id: 'scheidbare-werkwoorden',
    title: 'Scheidbare werkwoorden',
    summary: 'Opbellen: ik bel je op, ik heb je opgebeld.',
    keywords: ['scheidbaar', 'scheidbare werkwoorden', 'opbellen', 'uitgaan', 'voorvoegsel', 'partikel'],
    blocks: [
      { text: 'Bij veel werkwoorden staat er een klein woord voor: op, uit, mee, aan, af, terug… In een gewone zin gaat dat woordje naar **het eind**.', examples: ['opbellen → Ik **bel** je morgen **op**.', 'meegaan → **Ga** je **mee**?'] },
      { head: 'Bij elkaar', text: 'In een bijzin, met een tweede werkwoord, en met te blijft het één woord.', examples: ['…omdat ik je **opbel**.', 'Ik wil je **opbellen**.', 'Ik probeer je **op te bellen**.'] },
      { head: 'Voltooid deelwoord', text: 'De ge- komt in het midden.', examples: ['Ik heb je **opgebeld**.', 'We zijn **uitgegaan**.'] },
      { text: 'De klemtoon zit op het eerste stukje. Ligt de klemtoon niet daar (voorkómen, ondertékenen), dan gaat het werkwoord niet uit elkaar.' },
    ],
    related: ['woordvolgorde', 'voltooide-tijd', 'te-infinitief'],
  },
  {
    id: 'woordvolgorde',
    title: 'Woordvolgorde',
    summary: 'Het werkwoord staat op de tweede plaats.',
    keywords: ['woordvolgorde', 'zinsbouw', 'inversie', 'persoonsvorm', 'tweede plaats', 'v2'],
    blocks: [
      { text: 'In een gewone zin staat het vervoegde werkwoord (de persoonsvorm) altijd op **plaats twee**. Andere werkwoorden gaan naar het eind.', examples: ['Ik **drink** elke ochtend koffie.', 'Ik **heb** gisteren koffie **gedronken**.'] },
      { head: 'Inversie', text: 'Begin je met iets anders dan het onderwerp, dan schuift het onderwerp naar achter het werkwoord.', examples: ['Elke ochtend **drink ik** koffie.', 'Morgen **gaan we** naar Utrecht.'] },
      { head: 'Tijd, manier, plaats', text: 'Na het werkwoord komt meestal eerst de tijd, dan hoe, dan waar.', examples: ['Ik ga **morgen** **met de trein** **naar Utrecht**.'] },
    ],
    related: ['bijzin', 'vragen', 'scheidbare-werkwoorden'],
  },
  {
    id: 'bijzin',
    title: 'Bijzin',
    summary: 'Na omdat, dat, als, toen…: alle werkwoorden naar het eind.',
    keywords: ['bijzin', 'bijzinnen', 'omdat', 'dat', 'als', 'toen', 'voegwoord', 'voegwoorden', 'want'],
    blocks: [
      { text: 'Een bijzin begint met een woord als **omdat, dat, als, toen, wanneer, terwijl, hoewel, of, die**. In een bijzin staan alle werkwoorden **aan het eind**.', examples: ['Ik blijf thuis, omdat ik ziek **ben**.', 'Ik weet dat hij morgen **komt**.', 'Ze zegt dat ze het niet **heeft gezien**.'] },
      { head: 'Bijzin vooraan', text: 'Begint de zin met een bijzin, dan komt daarna meteen het werkwoord van de hoofdzin.', examples: ['Als het regent, **blijf** ik thuis.'] },
      { head: 'Want en maar', text: '**Want, maar, en, of** en **dus** maken geen bijzin: daarna is de volgorde gewoon.', examples: ['Ik blijf thuis, want ik **ben** ziek.'] },
    ],
    related: ['woordvolgorde', 'betrekkelijk'],
  },
  {
    id: 'vragen',
    title: 'Vragen stellen',
    summary: 'Het werkwoord vooraan, of na een vraagwoord.',
    keywords: ['vraag', 'vragen', 'vraagzin', 'vraagwoord', 'wie', 'wat', 'waar', 'wanneer', 'waarom', 'hoe'],
    blocks: [
      { head: 'Ja/nee-vraag', text: 'Het werkwoord staat vooraan.', examples: ['**Kom** je morgen?', '**Heb** je honger?'] },
      { head: 'Met een vraagwoord', text: 'Eerst het vraagwoord, dan het werkwoord.', examples: ['**Waar woon** je?', '**Wat doe** je morgen?'] },
      { table: [['wie', 'who'], ['wat', 'what'], ['waar', 'where'], ['wanneer', 'when'], ['waarom', 'why'], ['hoe', 'how'], ['welk(e)', 'which']] },
    ],
    related: ['woordvolgorde', 'tegenwoordige-tijd'],
  },
  {
    id: 'niet-geen',
    title: 'Niet of geen',
    summary: 'Geen bij een zelfstandig naamwoord zonder de/het, anders niet.',
    keywords: ['niet', 'geen', 'ontkenning', 'negatie', 'nooit', 'niets', 'niemand'],
    blocks: [
      { head: 'Geen', text: 'In plaats van **een** of van geen lidwoord.', examples: ['Ik heb **een** fiets. → Ik heb **geen** fiets.', 'Ik drink koffie. → Ik drink **geen** koffie.'] },
      { head: 'Niet', text: 'In alle andere gevallen: bij werkwoorden, bijvoeglijke naamwoorden, en woorden met de of het.', examples: ['Ik werk **niet**.', 'Het is **niet** koud.', 'Ik zie de bus **niet**.'] },
      { head: 'Waar staat niet?', text: 'Meestal aan het eind, maar vóór een bijvoeglijk naamwoord, een plaats en het tweede werkwoord.', examples: ['Ik ga **niet** naar school.', 'Ik heb het **niet** gezien.'] },
    ],
    related: ['woordvolgorde'],
  },
  {
    id: 'bijvoeglijk',
    title: 'Bijvoeglijk naamwoord: met of zonder -e',
    summary: 'De grote man, het grote huis, maar een groot huis.',
    keywords: ['bijvoeglijk naamwoord', 'adjectief', 'buigings-e', '-e', 'groot grote', 'verbuiging'],
    blocks: [
      { text: 'Staat een bijvoeglijk naamwoord vóór het woord, dan krijgt het bijna altijd een **-e**.', examples: ['de groot**e** man', 'het groot**e** huis', 'groot**e** huizen'] },
      { head: 'Zonder -e', text: 'Alleen bij een **het**-woord met **een**, geen, elk, veel of zonder lidwoord.', examples: ['**een** groot huis', 'geen mooi weer', 'koud water'] },
      { head: 'Na het werkwoord', text: 'Staat het achter het werkwoord, dan nooit een -e.', examples: ['Het huis is **groot**.'] },
      { text: 'Woorden op -en en stofnamen (houten, gouden) krijgen geen -e. Let op de spelling: groot → grote, wit → witte, lief → lieve.' },
    ],
    related: ['de-het', 'vergrotende-trap'],
  },
  {
    id: 'vergrotende-trap',
    title: 'Vergelijken: -er en -st',
    summary: 'Groot, groter, grootst.',
    keywords: ['vergrotende trap', 'overtreffende trap', 'vergelijken', 'comparatief', 'superlatief', 'dan', 'meer', 'meest'],
    blocks: [
      { text: 'Meer van iets: **-er** (+ dan). Het meest: **-st**.', examples: ['Jouw huis is groot**er** dan het mijne.', 'Dit is het groot**ste** huis.', 'Hij loopt het snel**st**.'] },
      { head: 'Woorden op -r', text: 'Die krijgen -der.', examples: ['duur → duur**der**', 'zwaar → zwaar**der**'] },
      { head: 'Onregelmatig', table: [['goed', 'beter', 'best'], ['veel', 'meer', 'meest'], ['weinig', 'minder', 'minst'], ['graag', 'liever', 'liefst']] },
      { text: 'Bij lange woorden kan ook meer en meest.', examples: ['**meer** interessant, het **meest** interessant'] },
    ],
    related: ['bijvoeglijk'],
  },
  {
    id: 'voornaamwoorden',
    title: 'Ik, mij, mijn',
    summary: 'Persoonlijke en bezittelijke voornaamwoorden.',
    keywords: ['voornaamwoord', 'voornaamwoorden', 'persoonlijk voornaamwoord', 'bezittelijk voornaamwoord', 'ik', 'mij', 'me', 'mijn', 'jouw', 'zijn', 'haar', 'ons', 'onze', 'hun', 'hen'],
    blocks: [
      {
        table: [
          ['ik', 'mij / me', 'mijn'],
          ['jij / je', 'jou / je', 'jouw / je'],
          ['u', 'u', 'uw'],
          ['hij', 'hem', 'zijn'],
          ['zij / ze', 'haar', 'haar'],
          ['het', 'het', 'zijn'],
          ['wij / we', 'ons', 'ons / onze'],
          ['jullie', 'jullie', 'jullie / je'],
          ['zij / ze', 'hen, hun / ze', 'hun'],
        ],
      },
      { text: 'De korte vormen (je, me, ze, we) gebruik je als er geen nadruk op ligt. Dat is in gewone spreektaal het vaakst.', examples: ['Ik zie **je** morgen.', 'Ik bedoel **jou**, niet hem!'] },
      { head: 'Ons of onze', text: '**Ons** bij een het-woord, **onze** bij een de-woord en bij meervoud.', examples: ['**ons** huis, **onze** auto, **onze** kinderen'] },
    ],
    related: ['wederkerend', 'aanwijzend'],
  },
  {
    id: 'aanwijzend',
    title: 'Deze, die, dit, dat',
    summary: 'Dichtbij of verder weg, de- of het-woord.',
    keywords: ['deze', 'die', 'dit', 'dat', 'aanwijzend voornaamwoord', 'aanwijzende voornaamwoorden'],
    blocks: [
      { table: [['', 'dichtbij', 'verder weg'], ['de-woord en meervoud', 'deze', 'die'], ['het-woord', 'dit', 'dat']] },
      { examples: ['**Deze** fiets is van mij, **die** daar is van jou.', '**Dit** huis is oud, **dat** huis is nieuw.'] },
      { text: 'Dit en dat gebruik je ook los, voor iets wat je aanwijst of net gezegd hebt.', examples: ['**Dat** is mijn broer.', '**Dit** zijn mijn kinderen.'] },
    ],
    related: ['de-het', 'betrekkelijk'],
  },
  {
    id: 'betrekkelijk',
    title: 'Die of dat in een bijzin',
    summary: 'De man die…, het huis dat…',
    keywords: ['betrekkelijk voornaamwoord', 'betrekkelijke bijzin', 'die', 'dat', 'wat', 'waar'],
    blocks: [
      { text: 'Vertel je meer over een woord, dan gebruik je **die** bij een de-woord en meervoud, en **dat** bij een het-woord. Het werkwoord gaat naar het eind.', examples: ['De man **die** daar staat, is mijn vader.', 'Het boek **dat** ik lees, is spannend.'] },
      { head: 'Wat', text: 'Na alles, iets, niets en een hele zin.', examples: ['Alles **wat** je zegt, klopt.'] },
      { head: 'Met een voorzetsel', text: 'Bij dingen: waar + voorzetsel. Bij mensen: voorzetsel + wie.', examples: ['Het mes **waarmee** ik snijd.', 'De vrouw **met wie** ik werk.'] },
    ],
    related: ['bijzin', 'aanwijzend', 'er'],
  },
  {
    id: 'modale-werkwoorden',
    title: 'Kunnen, moeten, willen, mogen',
    summary: 'Hulpwerkwoord + het hele werkwoord aan het eind.',
    keywords: ['modaal', 'modale werkwoorden', 'hulpwerkwoord', 'kunnen', 'moeten', 'willen', 'mogen', 'hoeven'],
    blocks: [
      { text: 'Deze werkwoorden zeggen iets over een ander werkwoord. Dat tweede werkwoord staat helemaal **aan het eind**, zonder te.', examples: ['Ik **kan** goed **zwemmen**.', 'Je **moet** morgen vroeg **opstaan**.'] },
      { table: [['kunnen', 'ik kan, jij kunt / kan', 'can'], ['moeten', 'ik moet', 'must, have to'], ['willen', 'ik wil, jij wilt / wil', 'want'], ['mogen', 'ik mag', 'may, be allowed']] },
      { head: 'Niet hoeven', text: 'Het tegenovergestelde van moeten is **niet hoeven te**.', examples: ['Je **hoeft** niet te komen.'] },
    ],
    related: ['woordvolgorde', 'te-infinitief', 'toekomst'],
  },
  {
    id: 'te-infinitief',
    title: 'Te en om te',
    summary: 'Ik probeer te slapen, ik ga om te werken.',
    keywords: ['te', 'om te', 'infinitief', 'te-infinitief', 'hele werkwoord'],
    blocks: [
      { text: 'Na veel werkwoorden komt **te** + het hele werkwoord.', examples: ['Ik probeer **te** slapen.', 'Het begint **te** regenen.'] },
      { head: 'Om te', text: 'Om … te zegt met welk doel.', examples: ['Ik ga naar de winkel **om** brood **te** kopen.'] },
      { head: 'Zonder te', text: 'Na kunnen, moeten, willen, mogen, gaan, komen, blijven, laten, zien en horen: geen te.', examples: ['Ik wil slapen.', 'Ik ga zwemmen.'] },
    ],
    related: ['modale-werkwoorden', 'scheidbare-werkwoorden'],
  },
  {
    id: 'wederkerend',
    title: 'Me, je, zich',
    summary: 'Werkwoorden die naar het onderwerp terugwijzen.',
    keywords: ['wederkerend', 'wederkerende werkwoorden', 'zich', 'reflexief', 'zichzelf'],
    blocks: [
      { text: 'Sommige werkwoorden hebben altijd een vorm van **zich** bij zich.', examples: ['zich vergissen → Ik **vergis me**.', 'zich haasten → Hij **haast zich**.'] },
      { table: [['ik', 'me'], ['jij', 'je'], ['u', 'u / zich'], ['hij, zij, het', 'zich'], ['wij', 'ons'], ['jullie', 'je'], ['zij', 'zich']] },
    ],
    related: ['voornaamwoorden'],
  },
  {
    id: 'er',
    title: 'Het woordje er',
    summary: 'Vier manieren om er te gebruiken.',
    keywords: ['er', 'daar', 'ermee', 'erover', 'eraan', 'voornaamwoordelijk bijwoord'],
    blocks: [
      { head: 'Er is, er zijn', text: 'Om te zeggen dat iets bestaat of ergens is.', examples: ['**Er** staat een man voor de deur.'] },
      { head: 'Plaats', text: 'In plaats van daar.', examples: ['Woon je in Utrecht? Ja, ik woon **er** al jaren.'] },
      { head: 'Aantal', text: 'Met een getal of veel, weinig, een paar.', examples: ['Hoeveel kinderen heb je? Ik heb **er** twee.'] },
      { head: 'Er + voorzetsel', text: 'In plaats van het of dat na een voorzetsel. Ook daar-, hier- en waar-.', examples: ['Ik denk **erover** na. (niet: over het)', '**Waarmee** schrijf je? **Hiermee**.'] },
    ],
    related: ['betrekkelijk', 'woordvolgorde'],
  },
]

rules.push(
  {
    id: 'voorzetsels',
    title: 'Voorzetsels',
    summary: 'In, op, aan, om: kleine woorden voor plaats en tijd.',
    keywords: ['voorzetsel', 'voorzetsels', 'in', 'op', 'aan', 'om', 'bij', 'naar', 'tijd', 'plaats'],
    blocks: [
      { text: 'Een voorzetsel staat voor een woord en zegt waar, wanneer of hoe. Vaak is er geen vaste regel en leer je het voorzetsel mee met de uitdrukking.' },
      { head: 'Plaats', table: [['in', 'binnen iets', 'in de kamer, in Utrecht'], ['op', 'bovenop, of een plek', 'op de tafel, op school'], ['aan', 'vast aan, tegen', 'aan de muur, aan zee'], ['bij', 'dichtbij, bij iemand thuis', 'bij het station, bij oma']] },
      { head: 'Tijd', table: [['om', 'een klokuur', 'om drie uur'], ['op', 'een dag', 'op maandag, op 5 mei'], ['in', 'een maand, jaar, seizoen', 'in mei, in 2024, in de zomer'], ['over', 'na een tijd vanaf nu', 'over een week']] },
      { head: 'Vaste combinaties', text: 'Veel werkwoorden hebben een eigen voorzetsel.', examples: ['wachten **op**', 'denken **aan**', 'houden **van**', 'kijken **naar**'] },
    ],
    related: ['er', 'woordvolgorde'],
  },
  {
    id: 'telwoorden',
    title: 'Getallen',
    summary: 'Eenentwintig, honderd, de derde.',
    keywords: ['telwoord', 'telwoorden', 'getal', 'getallen', 'tellen', 'rangtelwoord', 'derde', 'eerste'],
    blocks: [
      { head: 'Na twintig: eerst de eenheid', text: 'Je zegt eerst de eenheid, dan en, dan het tiental, als één woord.', examples: ['21 = **eenentwintig**', '35 = **vijfendertig**', '99 = **negenennegentig**'] },
      { head: 'Grote getallen', examples: ['100 = honderd', '250 = tweehonderdvijftig', '1000 = duizend', '2024 = tweeduizendvierentwintig'] },
      { head: 'Rangtelwoorden', text: 'Voor een volgorde: meestal **-de**, vanaf twintig en bij acht **-ste**. Onregelmatig: eerste, derde.', examples: ['de twee**de**, de vier**de**', 'de acht**ste**, de twintig**ste**', 'de **eerste**, de **derde**'] },
    ],
    related: ['de-het'],
  },
)

export const ruleById = new Map(rules.map((r) => [r.id, r]))

/** The grammar rule for a functiewoord: by the word itself first, then by its class. */
export function ruleForWord(lemma: string, wordClass: string | null): Rule | undefined {
  const byWord: Record<string, string> = {
    niet: 'niet-geen', geen: 'niet-geen', deze: 'aanwijzend', die: 'aanwijzend', dit: 'aanwijzend', dat: 'aanwijzend',
    zich: 'wederkerend', zichzelf: 'wederkerend', er: 'er', want: 'bijzin', maar: 'bijzin', te: 'te-infinitief', om: 'te-infinitief',
    wat: 'betrekkelijk', wie: 'vragen', waar: 'vragen', hoe: 'vragen', welke: 'vragen', welk: 'vragen', wanneer: 'vragen',
  }
  const byClass: Record<string, string> = {
    voegwoord: 'bijzin', voornaamwoord: 'voornaamwoorden', voorzetsel: 'voorzetsels', telwoord: 'telwoorden', 'voornaamwoordelijk bijwoord': 'er',
  }
  const id = byWord[lemma] ?? (wordClass ? byClass[wordClass] : undefined)
  return id ? ruleById.get(id) : undefined
}

/** Which rule the tap-to-explain terms in questions lead to. */
export const ruleForTerm: Record<string, string> = {
  'tegenwoordige tijd': 'tegenwoordige-tijd',
  'verleden tijd': 'verleden-tijd',
  'voltooid deelwoord': 'voltooide-tijd',
  'gebiedende wijs': 'gebiedende-wijs',
  'vergrotende trap': 'vergrotende-trap',
  'overtreffende trap': 'vergrotende-trap',
  'ik-vorm': 'tegenwoordige-tijd',
  'jij-vorm': 'tegenwoordige-tijd',
  'hij/zij-vorm': 'tegenwoordige-tijd',
  'wij-vorm': 'tegenwoordige-tijd',
  'jullie-vorm': 'tegenwoordige-tijd',
  'zij-vorm (meervoud)': 'tegenwoordige-tijd',
  lidwoord: 'de-het',
  meervoud: 'meervoud',
}

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()

/**
 * Rules for a search: a title or keyword that starts with the query, or a query of
 * several words that contains a title or keyword. Single short words like "de" only match
 * exactly, so ordinary word searches stay clean.
 */
export function searchRules(query: string): Rule[] {
  const q = fold(query)
  if (q.length < 2) return []
  return rules.filter((r) => {
    const words = [r.title, ...r.keywords].map(fold)
    return words.some((w) => (q.length >= 4 ? w.startsWith(q) || (q.includes(' ') && q.includes(w) && w.length >= 4) : w === q))
  })
}
