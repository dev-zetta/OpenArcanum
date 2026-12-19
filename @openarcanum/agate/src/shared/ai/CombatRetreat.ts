export function combatRetreatPosture(
  healthPercent: number | null,
  threshold: number | undefined,
  atPost: boolean,
  enemyInReach: boolean,
): 'advance' | 'return-to-post' | 'hold-post' | 'defend-post' {
  if (threshold === undefined || healthPercent === null || !(healthPercent <= threshold)) return 'advance'
  if (!atPost) return 'return-to-post'
  return enemyInReach ? 'defend-post' : 'hold-post'
}
