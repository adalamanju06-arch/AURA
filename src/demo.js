const now = Date.now() / 1000
const examples = [
  ['Generative AI market research', 'Running', 'Research', 'Analyzing industry trends', 62, 'Planning'],
  ['Q4 revenue analysis', 'Completed', 'Data Analyst', 'Completed revenue analysis', 178, 'Reporting'],
  [
    'Publish product landing page',
    'Approval',
    'Execution',
    'Requested approval to publish',
    315,
    'Coding',
  ],
  ['API integration tests', 'Running', 'Coding', 'Started writing test cases', 535, 'Verification'],
  ['Customer feedback summary', 'Completed', 'Reporting', 'Generated feedback report', 720, 'Document'],
  ['Competitor pricing analysis', 'Running', 'Data Analyst', 'Comparing pricing tiers', 870, 'Research'],
  ['Developer onboarding guide', 'Running', 'Document', 'Reading source files', 1200, 'Planning'],
  ['Monthly product update', 'Completed', 'Reporting', 'Prepared the update', 4500, 'Verification'],
  ['Inventory reconciliation', 'Failed', 'Data Analyst', 'Missing inventory file', 6300, 'Document'],
]
const topics = [
  'Research brief',
  'Sales forecast',
  'Campaign review',
  'Support report',
  'Pricing comparison',
  'Design audit',
  'User survey',
  'Quality checks',
  'Product summary',
  'Planning notes',
  'Project outline',
  'Release notes',
  'Market overview',
]
const counts = [8, 12, 9, 16, 11, 18, 10]
for (let i = 0; i < 7; i++) {
  for (let j = 0; j < counts[i]; j++) {
    examples.push([
      topics[(j + i) % topics.length] + ' · ' + (i + 1) + '-' + (j + 1),
      'Completed',
      ['Reporting', 'Coding', 'Research'][j % 3],
      'Delivered the result',
      (6 - i) * 86400 + 9000 + j * 3200,
      'Planning',
    ])
  }
}
export const samples = examples.map(([title, status, agent, detail, ago, partner], i) => ({
  id: 'example' + i,
  sample: true,
  title,
  prompt: title,
  status,
  model: 'Sample',
  current: status === 'Running' ? agent : '',
  team: ['Manager', partner, agent],
  created: now - ago - 960,
  tokens: 670 + ((i * 347) % 1560),
  logs: [
    { agent: partner, at: now - ago - 900, detail: 'Prepared task context' },
    { agent, detail, at: now - ago },
  ],
  result:
    status === 'Completed'
      ? 'Example output for ' + title + '. Run your own task to generate a full report.'
      : '',
}))
