/**
 * Short Dutch explanations of the grammar terms the questions use, each with an example.
 * **bold** in an example marks the form the term is about.
 */
export interface Term {
  title: string
  text: string
  example: string
}

const person = (who: string, ex: string, extra = ''): Term => ({
  title: `${who}-vorm`,
  text: `De vorm van het werkwoord die je na ${who} gebruikt.${extra}`,
  example: ex,
})

export const grammar: Record<string, Term> = {
  'tegenwoordige tijd': { title: 'Tegenwoordige tijd', text: 'Wat nu gebeurt, of wat altijd zo is.', example: 'Ik **loop** elke dag naar mijn werk.' },
  'verleden tijd': { title: 'Verleden tijd', text: 'Wat eerder gebeurde en nu voorbij is.', example: 'Gisteren **liepen** wij naar huis.' },
  'voltooid deelwoord': { title: 'Voltooid deelwoord', text: 'De vorm na hebben of zijn, voor iets wat af is. Vaak begint hij met ge-.', example: 'Ik heb de hele dag **gelopen**.' },
  'gebiedende wijs': { title: 'Gebiedende wijs', text: 'De vorm voor een opdracht of een verzoek.', example: '**Loop** even mee!' },
  'vergrotende trap': { title: 'Vergrotende trap', text: 'Meer van iets dan iets anders. Meestal met -er.', example: 'Jouw huis is **groter** dan het mijne.' },
  'overtreffende trap': { title: 'Overtreffende trap', text: 'Het meest van iets. Meestal met -st.', example: 'Dit is het **grootste** huis van de straat.' },
  'ik-vorm': person('ik', 'Ik **werk** thuis.'),
  'jij-vorm': person('jij', 'Jij **werkt** thuis.', ' Staat jij achter het werkwoord, dan valt de -t weg: Werk jij thuis?'),
  'hij/zij-vorm': person('hij, zij (één persoon) of het', 'Zij **werkt** thuis.'),
  'wij-vorm': person('wij of we', 'Wij **werken** thuis.'),
  'jullie-vorm': person('jullie', 'Jullie **werken** thuis.'),
  'zij-vorm (meervoud)': person('zij of ze, als het om meer mensen gaat', 'Zij **werken** thuis.'),
  lidwoord: { title: 'Lidwoord', text: 'De, het of een vóór een zelfstandig naamwoord. De meeste woorden hebben de; verkleinwoorden hebben altijd het.', example: '**de** fiets, **het** huis, **het** fietsje' },
  meervoud: { title: 'Meervoud', text: 'Meer dan één. Meestal met -en of -s erachter.', example: 'één huis, twee **huizen**' },
}

// person() builds the title from its first argument; keep the short names as titles.
grammar['hij/zij-vorm'].title = 'Hij/zij-vorm'
grammar['wij-vorm'].title = 'Wij-vorm'
grammar['zij-vorm (meervoud)'].title = 'Zij-vorm (meervoud)'
