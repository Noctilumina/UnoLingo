// Feestdagen en tradities. m: the month for the calendar in the Gids (none: no fixed month).
// q: [question, right answer, three wrong answers]. img: the nl.wikipedia article whose picture is used.
export default [
  {
    n: 'Nieuwjaarsdag', s: '1 januari', m: 1, img: 'Nieuwjaarsduik',
    t: 'Op 1 januari begint het nieuwe jaar. Mensen wensen elkaar een gelukkig nieuwjaar. In Scheveningen en op andere stranden springen duizenden mensen in de koude zee: de nieuwjaarsduik.',
    w: ['het jaar', 'wensen', 'de zee', 'koud'],
    q: [
      ['Wat wensen mensen elkaar op 1 januari?', 'Gelukkig nieuwjaar', 'Gefeliciteerd', 'Fijne vakantie', 'Goed weekend'],
      ['Wat is een nieuwjaarsduik?', 'In de koude zee springen', 'Een groot diner', 'Oliebollen bakken', 'Een lange wandeling'],
    ],
  },
  {
    n: 'Carnaval', s: 'februari of maart', m: 2,
    t: 'Carnaval vieren ze vooral in het zuiden, in Brabant en Limburg. Mensen verkleden zich en er zijn optochten met grote wagens. Het feest duurt een paar dagen, vlak voor de vastentijd.',
    w: ['vieren', 'zich verkleden', 'het zuiden', 'de optocht'],
    q: [
      ['Waar vieren ze vooral carnaval?', 'In Brabant en Limburg', 'In Friesland en Groningen', 'In Noord-Holland', 'Op de Waddeneilanden'],
      ['Wat doen mensen met carnaval?', 'Zich verkleden', 'Paaseieren zoeken', 'Lampionnen maken', 'Twee minuten stil zijn'],
    ],
  },
  {
    n: 'Pasen', s: 'maart of april', m: 4, img: 'Paasei',
    t: 'Met Pasen zoeken kinderen paaseieren in de tuin. Veel families hebben een uitgebreide paasbrunch. Eerste en tweede paasdag, de zondag en de maandag, zijn vrije dagen.',
    w: ['zoeken', 'het ei', 'de tuin', 'vrij'],
    q: [
      ['Wat zoeken kinderen met Pasen?', 'Paaseieren', 'Pepernoten', 'Oliebollen', 'Lampionnen'],
      ['Wanneer is het Pasen?', 'In maart of april', 'In december', 'Op 1 mei', 'In de zomer'],
    ],
  },
  {
    n: 'Koningsdag', s: '27 april', m: 4, img: 'Vrijmarkt',
    t: 'Op Koningsdag viert Nederland de verjaardag van koning Willem-Alexander. Veel mensen dragen oranje. Op de vrijmarkt mag iedereen op straat spullen verkopen. Valt 27 april op een zondag? Dan is Koningsdag op 26 april.',
    w: ['de koning', 'de verjaardag', 'de markt', 'oranje', 'verkopen'],
    q: [
      ['Wanneer is Koningsdag?', '27 april', '30 april', '5 mei', '5 december'],
      ['Welke kleur dragen veel mensen op Koningsdag?', 'Oranje', 'Rood', 'Blauw', 'Groen'],
      ['Wat is de vrijmarkt?', 'Iedereen mag op straat spullen verkopen', 'Een markt met gratis eten', 'Een markt alleen voor boeren', 'Een veiling van de koning'],
    ],
  },
  {
    n: 'Dodenherdenking', s: '4 mei', m: 5, img: 'Nationale Dodenherdenking',
    t: 'Op 4 mei om acht uur \'s avonds is het in heel Nederland twee minuten stil. Zo herdenken we de mensen die in oorlogen zijn gestorven, vooral in de Tweede Wereldoorlog. Op de Dam in Amsterdam leggen de koning en de koningin een krans.',
    w: ['stil', 'de oorlog', 'herdenken', 'sterven'],
    q: [
      ['Wanneer is Dodenherdenking?', '4 mei', '5 mei', '27 april', '11 november'],
      ['Hoe lang is het stil op 4 mei?', 'Twee minuten', 'Eén minuut', 'Vijf minuten', 'Een uur'],
      ['Hoe laat begint de stilte op 4 mei?', 'Om acht uur \'s avonds', 'Om twaalf uur \'s middags', 'Om zes uur \'s ochtends', 'Om middernacht'],
    ],
  },
  {
    n: 'Bevrijdingsdag', s: '5 mei', m: 5, img: 'Bevrijdingsdag',
    t: 'Op 5 mei 1945 was Nederland weer vrij na de Tweede Wereldoorlog. Op Bevrijdingsdag vieren we de vrijheid. In veel steden zijn er bevrijdingsfestivals met muziek.',
    w: ['vrij', 'de vrijheid', 'de oorlog', 'het festival'],
    q: [
      ['Wat vieren we op 5 mei?', 'Het einde van de oorlog in Nederland', 'De verjaardag van de koning', 'Het nieuwe jaar', 'De komst van Sinterklaas'],
      ['In welk jaar werd Nederland bevrijd?', '1945', '1918', '1940', '1950'],
    ],
  },
  {
    n: 'Moederdag', s: 'tweede zondag van mei', m: 5,
    t: 'Op de tweede zondag van mei is het Moederdag. Kinderen geven hun moeder bloemen, een kaart of een ontbijt op bed. Vaderdag is een maand later, op de derde zondag van juni.',
    w: ['de moeder', 'de bloem', 'het ontbijt', 'de vader'],
    q: [
      ['Wanneer is Moederdag?', 'De tweede zondag van mei', 'De eerste maandag van april', '1 mei', 'De laatste zondag van juni'],
      ['Wanneer is Vaderdag?', 'De derde zondag van juni', 'De tweede zondag van mei', '1 juni', 'De eerste zondag van juli'],
    ],
  },
  {
    n: 'Hemelvaartsdag', s: 'veertig dagen na Pasen', m: 5,
    t: 'Hemelvaartsdag is altijd op een donderdag, veertig dagen na Pasen. Het is een vrije dag. Veel mensen nemen de vrijdag erna ook vrij: dan hebben ze een lang weekend.',
    w: ['de donderdag', 'vrij', 'het weekend', 'lang'],
    q: [
      ['Op welke dag van de week valt Hemelvaartsdag?', 'Donderdag', 'Maandag', 'Vrijdag', 'Zondag'],
      ['Hoeveel dagen na Pasen is Hemelvaartsdag?', 'Veertig', 'Tien', 'Vijftig', 'Honderd'],
    ],
  },
  {
    n: 'Pinksteren', s: 'mei of juni', m: 6,
    t: 'Pinksteren is vijftig dagen na Pasen. Eerste pinksterdag is een zondag; tweede pinksterdag, de maandag, is een vrije dag. Veel mensen gaan dan een weekend weg.',
    w: ['de zondag', 'de maandag', 'vrij', 'weggaan'],
    q: [
      ['Hoeveel dagen na Pasen is Pinksteren?', 'Vijftig', 'Veertig', 'Tien', 'Honderd'],
      ['Welke dag van Pinksteren is een vrije werkdag?', 'Tweede pinksterdag, de maandag', 'De vrijdag ervoor', 'De woensdag erna', 'De zaterdag ervoor'],
    ],
  },
  {
    n: 'Keti Koti', s: '1 juli', m: 7, img: 'Keti Koti',
    t: 'Op 1 juli is het Keti Koti: "de ketenen zijn verbroken". Dan herdenken en vieren we het einde van de slavernij in Suriname en op de Antillen, in 1863. Er zijn festivals, muziek en traditionele kleding.',
    w: ['herdenken', 'vieren', 'de slavernij', 'de kleding'],
    q: [
      ['Wat herdenken we met Keti Koti?', 'Het einde van de slavernij', 'Het einde van de Tweede Wereldoorlog', 'De verjaardag van de koning', 'Het begin van de lente'],
      ['Wanneer is Keti Koti?', '1 juli', '5 mei', '4 mei', '11 november'],
    ],
  },
  {
    n: 'Prinsjesdag', s: 'derde dinsdag van september', m: 9, img: 'Prinsjesdag',
    t: 'Op Prinsjesdag rijdt de koning in een koets door Den Haag. Hij leest de troonrede voor: de plannen van de regering voor het komende jaar. Veel vrouwen in de politiek dragen een opvallende hoed.',
    w: ['de koning', 'de koets', 'de regering', 'de hoed', 'het plan'],
    q: [
      ['Wanneer is Prinsjesdag?', 'De derde dinsdag van september', '27 april', 'De eerste maandag van mei', '5 december'],
      ['Wat leest de koning voor op Prinsjesdag?', 'De troonrede', 'Het Wilhelmus', 'Het journaal', 'Een gedicht van Sinterklaas'],
      ['In welke stad is Prinsjesdag?', 'Den Haag', 'Amsterdam', 'Rotterdam', 'Utrecht'],
    ],
  },
  {
    n: 'Sint-Maarten', s: '11 november', m: 11, img: 'Sint-Maarten (feest)',
    t: 'Op 11 november lopen kinderen \'s avonds met een lampion langs de deuren. Ze zingen een liedje en krijgen snoep of fruit. Het feest is vooral bekend in het noorden en in Utrecht en Limburg.',
    w: ['de deur', 'zingen', 'het snoep', 'de avond'],
    q: [
      ['Wanneer is Sint-Maarten?', '11 november', '5 december', '1 november', '31 oktober'],
      ['Waarmee lopen kinderen op Sint-Maarten langs de deuren?', 'Een lampion', 'Een kerstboom', 'Een paasei', 'Een vlag'],
    ],
  },
  {
    n: 'Intocht van Sinterklaas', s: 'half november', m: 11, img: 'Intocht van Sinterklaas',
    t: 'Half november komt Sinterklaas met de stoomboot aan in Nederland, elk jaar in een andere stad. Kinderen kijken naar de intocht op televisie. Daarna mogen ze hun schoen zetten.',
    w: ['de stoomboot', 'de schoen', 'de televisie', 'aankomen'],
    q: [
      ['Hoe komt Sinterklaas naar Nederland?', 'Met de stoomboot', 'Met het vliegtuig', 'Met de trein', 'Op de fiets'],
      ['Wat doen kinderen als Sinterklaas in het land is?', 'Hun schoen zetten', 'Een kerstboom kopen', 'Eieren zoeken', 'Een lampion maken'],
    ],
  },
  {
    n: 'Pakjesavond', s: '5 december', m: 12, img: 'Sinterklaas',
    t: 'Op 5 december is het pakjesavond. Families geven elkaar cadeautjes, vaak met een gedicht en een surprise: een cadeau in een grappige verpakking. Ze eten pepernoten en chocoladeletters.',
    w: ['het cadeau', 'het gedicht', 'de familie', 'de chocolade'],
    q: [
      ['Wanneer is pakjesavond?', '5 december', '25 december', '6 januari', '11 november'],
      ['Wat schrijf je bij een cadeau voor pakjesavond?', 'Een gedicht', 'Een brief aan de koning', 'Een recept', 'Een boodschappenlijst'],
      ['Wat is een surprise?', 'Een cadeau in een grappige verpakking', 'Een soort koekje', 'Een liedje voor Sinterklaas', 'Een verrassingsfeest op school'],
    ],
  },
  {
    n: 'Kerstmis', s: '25 en 26 december', m: 12, img: 'Kerstboom',
    t: 'Met Kerst hebben veel mensen een kerstboom met lichtjes in huis. Op eerste en tweede kerstdag eten families samen een uitgebreid kerstdiner. Beide dagen zijn vrije dagen.',
    w: ['de boom', 'het licht', 'het diner', 'samen'],
    q: [
      ['Hoeveel kerstdagen zijn er in Nederland?', 'Twee', 'Eén', 'Drie', 'Vier'],
      ['Wanneer is eerste kerstdag?', '25 december', '24 december', '5 december', '31 december'],
    ],
  },
  {
    n: 'Oudejaarsavond', s: '31 december', m: 12, img: 'Oliebol',
    t: 'Op 31 december eten veel mensen oliebollen en appelflappen. Om twaalf uur \'s nachts begint het nieuwe jaar. Mensen proosten met champagne, kijken naar vuurwerk en wensen elkaar een gelukkig nieuwjaar.',
    w: ['het jaar', 'het vuurwerk', 'de nacht', 'kijken'],
    q: [
      ['Wat eten veel Nederlanders op oudejaarsavond?', 'Oliebollen', 'Pepernoten', 'Paaseieren', 'Haring'],
      ['Hoe laat begint het nieuwe jaar?', 'Om twaalf uur \'s nachts', 'Om acht uur \'s avonds', 'Om zes uur \'s ochtends', 'Om twaalf uur \'s middags'],
    ],
  },
  {
    n: 'Suikerfeest', s: 'einde van de ramadan',
    t: 'Het Suikerfeest is het feest aan het einde van de ramadan, de vastenmaand van de islam. Moslims in Nederland vieren het met familie, lekker eten, snoep en soms nieuwe kleren.',
    w: ['het feest', 'de familie', 'vasten', 'de kleren'],
    q: [
      ['Wanneer is het Suikerfeest?', 'Aan het einde van de ramadan', 'Op 1 januari', 'Na de kerst', 'In de week van Koningsdag'],
      ['Wat is de ramadan?', 'De vastenmaand van de islam', 'Een joodse feestdag', 'Een christelijk feest in december', 'Een oogstfeest in de herfst'],
    ],
  },
]
