// Politiek: how the Netherlands is governed. Facts about institutions, not about parties of the day.
export default [
  {
    n: 'De Tweede Kamer', s: '150 leden', pk: 'none',
    t: 'De Tweede Kamer heeft 150 leden. Ze maken samen met de regering de wetten en controleren de ministers. Elke vier jaar, of eerder als het kabinet valt, kiezen Nederlanders een nieuwe Tweede Kamer.',
    w: ['de wet', 'controleren', 'kiezen', 'de minister'],
    q: [
      ['Hoeveel leden heeft de Tweede Kamer?', '150', '75', '100', '225'],
      ['Hoe vaak zijn er normaal Tweede Kamerverkiezingen?', 'Elke vier jaar', 'Elk jaar', 'Elke twee jaar', 'Elke zeven jaar'],
    ],
  },
  {
    n: 'De Eerste Kamer', s: '75 leden', pk: 'none',
    t: 'De Eerste Kamer heeft 75 leden en wordt ook wel de Senaat genoemd. Ze stemt als laatste over nieuwe wetten. De leden worden niet direct door de mensen gekozen, maar door de Provinciale Staten.',
    w: ['de wet', 'stemmen', 'kiezen', 'het lid'],
    q: [
      ['Hoeveel leden heeft de Eerste Kamer?', '75', '150', '50', '100'],
      ['Wie kiezen de leden van de Eerste Kamer?', 'De Provinciale Staten', 'Alle Nederlanders direct', 'De koning', 'De Tweede Kamer'],
      ['Hoe heet de Eerste Kamer ook?', 'De Senaat', 'Het Parlement', 'De Raad', 'Het Kabinet'],
    ],
  },
  {
    n: 'Het kabinet', s: 'de regering', pk: 'none',
    t: 'Het kabinet bestaat uit de ministers en de staatssecretarissen. De minister-president leidt het kabinet. Elke minister is verantwoordelijk voor een eigen onderwerp, zoals onderwijs of zorg.',
    w: ['de minister', 'leiden', 'verantwoordelijk', 'het onderwijs'],
    q: [
      ['Wie leidt het kabinet?', 'De minister-president', 'De koning', 'De voorzitter van de Tweede Kamer', 'De burgemeester van Den Haag'],
      ['Wie zitten er in het kabinet?', 'Ministers en staatssecretarissen', 'Alle Kamerleden', 'De burgemeesters', 'De rechters'],
    ],
  },
  {
    n: 'De coalitie', s: 'samen regeren', pk: 'none',
    t: 'Geen enkele partij heeft in Nederland ooit alleen de meerderheid gehaald. Daarom vormen een paar partijen samen een coalitie. Na de verkiezingen praten ze vaak maanden over een regeerakkoord: de formatie.',
    w: ['de partij', 'samen', 'de meerderheid', 'praten'],
    q: [
      ['Waarom regeren er altijd meerdere partijen samen?', 'Geen partij heeft alleen een meerderheid', 'Dat staat zo in de Grondwet', 'De koning wil dat', 'Partijen mogen niet alleen regeren'],
      ['Hoe heet het praten over een nieuw kabinet na de verkiezingen?', 'De formatie', 'De troonrede', 'Het debat', 'De peiling'],
    ],
  },
  {
    n: 'Stemmen met het rode potlood', s: 'verkiezingen', img: 'Rood potlood', pk: 'none',
    t: 'In het stemhokje kleur je op een groot stembiljet met een rood potlood het hokje voor je kandidaat. Vanaf je achttiende mag je stemmen. Je neemt je stempas en je identiteitsbewijs mee.',
    w: ['stemmen', 'het potlood', 'rood', 'de kandidaat'],
    q: [
      ['Waarmee stem je in Nederland?', 'Met een rood potlood', 'Met een blauwe pen', 'Op een computer', 'Met je handtekening'],
      ['Vanaf welke leeftijd mag je stemmen?', '18 jaar', '16 jaar', '21 jaar', '25 jaar'],
      ['Wat neem je mee naar het stembureau?', 'Je stempas en je identiteitsbewijs', 'Alleen je bankpas', 'Een pasfoto', 'Je paspoort en je geboorteakte'],
    ],
  },
  {
    n: 'Gemeenteraadsverkiezingen', s: 'stemmen voor je gemeente', pk: 'none',
    t: 'Elke vier jaar kies je de gemeenteraad van je woonplaats. Ook mensen zonder Nederlands paspoort mogen meestal meestemmen: inwoners uit de EU, en anderen die vijf jaar legaal in Nederland wonen.',
    w: ['de gemeente', 'kiezen', 'het paspoort', 'wonen'],
    q: [
      ['Wie mogen er ook stemmen bij gemeenteraadsverkiezingen?', 'Buitenlanders die er vijf jaar legaal wonen', 'Alleen mensen met een Nederlands paspoort', 'Alleen mensen ouder dan 30', 'Alleen huiseigenaren'],
      ['Wat kies je bij de gemeenteraadsverkiezingen?', 'De gemeenteraad', 'De burgemeester', 'De koning', 'De minister-president'],
    ],
  },
  {
    n: 'De burgemeester', s: 'hoofd van de gemeente', pk: 'none',
    t: 'De burgemeester leidt de gemeente, samen met de wethouders. In Nederland kies je de burgemeester niet zelf: de regering benoemt hem of haar, na advies van de gemeenteraad. De burgemeester zorgt ook voor de openbare orde.',
    w: ['de gemeente', 'leiden', 'benoemen', 'de orde'],
    q: [
      ['Hoe krijgt een gemeente een burgemeester?', 'De regering benoemt hem', 'De inwoners kiezen hem', 'De koning kiest een familielid', 'Hij wordt geloot'],
      ['Wie besturen samen met de burgemeester de gemeente?', 'De wethouders', 'De ministers', 'De Kamerleden', 'De rechters'],
    ],
  },
  {
    n: 'De provincie', s: 'twaalf provincies', pk: 'none',
    t: 'Nederland heeft twaalf provincies. Elke provincie heeft Provinciale Staten, die je elke vier jaar kiest. De provincie gaat over natuur, wegen en openbaar vervoer in de regio. De Commissaris van de Koning is de voorzitter.',
    w: ['de provincie', 'de natuur', 'de weg', 'het vervoer'],
    q: [
      ['Hoeveel provincies heeft Nederland?', 'Twaalf', 'Tien', 'Elf', 'Vijftien'],
      ['Wie is de voorzitter van een provincie?', 'De Commissaris van de Koning', 'De burgemeester', 'De minister-president', 'De wethouder'],
    ],
  },
  {
    n: 'De waterschappen', s: 'dijken en water', img: 'Waterschap', pk: 'none',
    t: 'Waterschappen zorgen voor de dijken, het waterpeil en schoon water. Ze zijn de oudste democratische besturen van Nederland: sommige bestaan al sinds de 13e eeuw. Je kiest het bestuur tegelijk met de Provinciale Staten.',
    w: ['de dijk', 'het water', 'schoon', 'oud'],
    q: [
      ['Waar zorgen de waterschappen voor?', 'Dijken en schoon water', 'Scholen en ziekenhuizen', 'Treinen en bussen', 'Belastingen en uitkeringen'],
      ['Sinds wanneer bestaan sommige waterschappen al?', 'De 13e eeuw', 'De 20e eeuw', '1848', '1945'],
    ],
  },
  {
    n: 'De Grondwet', s: 'de belangrijkste wet', img: 'Johan Rudolph Thorbecke', pk: 'none',
    t: 'De Grondwet is de belangrijkste wet van Nederland. Daarin staan de grondrechten, zoals vrijheid van meningsuiting en godsdienst. In 1848 schreef Thorbecke een nieuwe Grondwet: sindsdien beslist het parlement en niet meer de koning.',
    w: ['de wet', 'belangrijk', 'de vrijheid', 'beslissen'],
    q: [
      ['Wie schreef de Grondwet van 1848?', 'Thorbecke', 'Willem van Oranje', 'Erasmus', 'Multatuli'],
      ['Wat staat er onder andere in de Grondwet?', 'De grondrechten, zoals vrijheid van meningsuiting', 'Alle verkeersregels', 'De namen van alle Kamerleden', 'De prijzen in de supermarkt'],
    ],
  },
  {
    n: 'Artikel 1', s: 'gelijke behandeling', pk: 'none',
    t: 'Artikel 1 van de Grondwet zegt dat iedereen in Nederland in gelijke gevallen gelijk wordt behandeld. Discriminatie vanwege godsdienst, levensovertuiging, politieke voorkeur, ras, geslacht, handicap of seksuele gerichtheid is niet toegestaan.',
    w: ['gelijk', 'behandelen', 'de discriminatie', 'toestaan'],
    q: [
      ['Waarover gaat artikel 1 van de Grondwet?', 'Gelijke behandeling en geen discriminatie', 'De koning', 'De verkiezingen', 'Het belastingstelsel'],
      ['Wat verbiedt artikel 1?', 'Discriminatie', 'Demonstreren', 'Stemmen', 'Kritiek op de regering'],
    ],
  },
  {
    n: 'Constitutionele monarchie', s: 'koning en parlement', pk: 'none',
    t: 'Nederland is een constitutionele monarchie: er is een koning, maar de Grondwet bepaalt wat hij mag. De koning is onschendbaar; de ministers zijn verantwoordelijk. Het parlement maakt samen met de regering de wetten.',
    w: ['de koning', 'bepalen', 'verantwoordelijk', 'de wet'],
    q: [
      ['Wie zijn verantwoordelijk voor wat de regering doet?', 'De ministers', 'De koning', 'De burgemeesters', 'De rechters'],
      ['Wat bepaalt wat de koning mag doen?', 'De Grondwet', 'De koning zelf', 'De Europese Unie', 'De paus'],
    ],
  },
  {
    n: 'Vrouwenkiesrecht', s: 'sinds 1919', img: 'Aletta Jacobs', pk: 'persoon',
    t: 'Sinds 1919 mogen vrouwen in Nederland stemmen. Aletta Jacobs, de eerste vrouwelijke arts van Nederland, streed er lang voor. Mannen kregen algemeen kiesrecht in 1917.',
    w: ['de vrouw', 'stemmen', 'de arts', 'strijden'],
    q: [
      ['Sinds wanneer mogen vrouwen in Nederland stemmen?', '1919', '1848', '1945', '1965'],
      ['Wie streed voor het vrouwenkiesrecht?', 'Aletta Jacobs', 'Anne Frank', 'Annie M.G. Schmidt', 'Koningin Juliana'],
    ],
  },
  {
    n: 'Het poldermodel', s: 'overleg en compromis', pk: 'none',
    t: 'Bij het poldermodel praten de regering, werkgevers en vakbonden met elkaar tot ze een compromis vinden. Het woord komt van de polder: vroeger moest iedereen samenwerken om het water buiten te houden.',
    w: ['het overleg', 'de polder', 'samenwerken', 'het compromis'],
    q: [
      ['Wat is het poldermodel?', 'Overleggen tot je een compromis vindt', 'Een manier om polders droog te malen', 'Een soort verkiezing', 'Een sport op het ijs'],
      ['Wie praten er mee in het poldermodel?', 'Regering, werkgevers en vakbonden', 'Alleen de koning en de ministers', 'Alleen de boeren', 'Alleen de burgemeesters'],
    ],
  },
  {
    n: 'De Miljoenennota', s: 'het koffertje', img: 'Miljoenennota', pk: 'none',
    t: 'Op Prinsjesdag biedt de minister van Financiën de Tweede Kamer de Miljoenennota aan: de begroting voor het komende jaar. Hij of zij draagt die in een bekend koffertje.',
    w: ['de begroting', 'het jaar', 'de minister', 'de koffer'],
    q: [
      ['Wat staat er in de Miljoenennota?', 'De begroting voor het komende jaar', 'De uitslag van de verkiezingen', 'De namen van de ministers', 'De nieuwe wetten van de koning'],
      ['Waarin draagt de minister van Financiën de Miljoenennota?', 'In een koffertje', 'In een rugzak', 'In een gouden kist', 'In een envelop'],
    ],
  },
  {
    n: 'De Europese Unie', s: 'Nederland als oprichter', img: 'Europese Unie', pk: 'none',
    t: 'In 1957 richtte Nederland met vijf andere landen de Europese Economische Gemeenschap op, de voorloper van de Europese Unie. Elke vijf jaar kiezen Nederlanders hun leden van het Europees Parlement. Nederland betaalt sinds 2002 met de euro.',
    w: ['het land', 'kiezen', 'betalen', 'het parlement'],
    q: [
      ['Hoe vaak zijn er verkiezingen voor het Europees Parlement?', 'Elke vijf jaar', 'Elke vier jaar', 'Elk jaar', 'Elke tien jaar'],
      ['Sinds wanneer betaalt Nederland met de euro?', '2002', '1957', '1992', '2010'],
    ],
  },
  {
    n: 'De Raad van State', s: 'adviseur en rechter', pk: 'none',
    t: 'De Raad van State geeft de regering advies over nieuwe wetten. Het is ook de hoogste rechter in zaken tussen burgers en de overheid. De koning is officieel de voorzitter.',
    w: ['het advies', 'de wet', 'de rechter', 'de overheid'],
    q: [
      ['Wat doet de Raad van State?', 'Advies geven over wetten', 'Verkiezingen organiseren', 'De belasting innen', 'Dijken onderhouden'],
      ['Wie is officieel de voorzitter van de Raad van State?', 'De koning', 'De minister-president', 'De burgemeester van Den Haag', 'De voorzitter van de Tweede Kamer'],
    ],
  },
]
