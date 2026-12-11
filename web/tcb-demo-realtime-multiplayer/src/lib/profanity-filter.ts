const BLOCKED_WORDS = [
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'cunt',
  'dick',
  'nigger',
  'faggot',
  'slut',
  'whore',
]

const PROFANITY_REGEX = new RegExp(`\\b(${BLOCKED_WORDS.join('|')})\\b`, 'i')

export function containsProfanity(text: string): boolean {
  return PROFANITY_REGEX.test(text)
}
