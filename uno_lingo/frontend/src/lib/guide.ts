/**
 * The grammar guide of the language being learned: the Dutch rules and terms, or the German
 * ones in the Duits course. Screens use these instead of rules.ts and grammar.ts directly.
 */
import { lang } from './course.svelte'
import { grammar, type Term } from './grammar'
import { ruleForTerm, ruleForWord, rules, searchRules, type Rule } from './rules'
import { grammarDe, ruleForTermDe, ruleForWordDe, rulesDe } from './rules-de'

const german = () => lang() === 'de'

const byIdNl = new Map(rules.map((r) => [r.id, r]))
const byIdDe = new Map(rulesDe.map((r) => [r.id, r]))

export const guideRules = (): Rule[] => (german() ? rulesDe : rules)

export const guideRule = (id: string): Rule | undefined => (german() ? byIdDe : byIdNl).get(id)

export const guideRuleForWord = (lemma: string, wordClass: string | null) =>
  german() ? ruleForWordDe(lemma, wordClass) : ruleForWord(lemma, wordClass)

export const guideRuleForTerm = (term: string): string | undefined => (german() ? ruleForTermDe : ruleForTerm)[term]

export const guideTerms = (): Record<string, Term> => (german() ? grammarDe : grammar)

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()

/** As searchRules, over the rules of the language being learned. */
export function guideSearch(query: string): Rule[] {
  if (!german()) return searchRules(query)
  const q = fold(query)
  if (q.length < 2) return []
  return rulesDe.filter((r) => {
    const words = [r.title, ...r.keywords].map(fold)
    return words.some((w) => (q.length >= 4 ? w.startsWith(q) || (q.includes(' ') && q.includes(w) && w.length >= 4) : w === q))
  })
}
