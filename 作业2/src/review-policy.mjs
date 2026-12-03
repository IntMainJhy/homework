export const opinions = [
  ['acknowledged', '已人工核阅资料'],
  ['needs-info', '要求补充资料'],
  ['escalated', '转人工协调'],
];

export function canReview(result) {
  return result.sources.length === 1 && ['review', 'manual', 'needs-info'].includes(result.status);
}
