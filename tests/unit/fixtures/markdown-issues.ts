export const issues: readonly (readonly [string, string])[] = [
  [
    'filtered export',
    'The export contains only the header after selecting a region.\n\n### Steps\n\n1. Filter by North.\n2. Choose Export.\n\nExpected: one row.\n',
  ],
  [
    'payment issue',
    '## Duplicate payment\n\nI see **two** receipts for one *order*.\n\n- Account: demo\n- Time: 12:43 UTC\n',
  ],
  [
    'runbook',
    'Deploy on Tuesday.\n\n+ [ ] Pause the job\n+ [X] Save the audit log\n+ [ ] Restart\n',
  ],
  [
    'mixed nesting',
    '- Parent\n  1. first\n  2. second\n     - [x] done\n     - [ ] next\n- Sibling\n\nTail',
  ],
  [
    'loose list',
    '* first paragraph\n\n  Another paragraph.\n\n* second item\n\nAfter.',
  ],
  [
    'tight list',
    '* first\n* second\n  * child\n    1. number\n    2. second\n* last\n',
  ],
  [
    'nested quote',
    '> Regression note\n>\n> > Reproduced on beta\n> >\n> > - [ ] Recheck\n\nOwner: support',
  ],
  [
    'fence in list',
    '- Repro\n\n  ~~~js source\n  console.log(1)\n  ~~~\n\n- Result\n',
  ],
  [
    'indented code in list',
    '1. From the terminal\n\n       echo foo\n       echo bar\n\n2. Inspect the result.\n',
  ],
  ['code first in list', '-   ```txt\n    first\n    ```\n\n- text follows'],
  ['empty ordered item', '2.\n3. Repro\n4.\n\nEnd'],
  ['empty task', 'Before\n\n- [ ]\n- [x] done\n\nAfter'],
  ['checked with a tab', '👩‍💻 Test\r\n\r\n- [X]\tReady\r\n  - [ ] Review\r\n'],
  ['adjacent list families', '+ first\n\n- second\n\n3) third\n\n1. fourth'],
  ['line endings', '\r\n  Intro  \r\n\r\n## Heading\n\nEnd\r\n\t\r\n'],
  [
    'trailing spaces',
    'Keep two spaces  \nnext line\\\nthird line\n\nTrailing   ',
  ],
  ['one line without final newline', 'Update the summary'],
  ['blank source', ' \t\r\n\r\n  '],
  ['long line', 'A ' + 'export '.repeat(1650) + 'done\n\nTail'],
  [
    'table',
    '## Compare\n\n| Region | Orders | Ready |\n|:--|--:|:-:|\n| North | 10 | yes |\n\nSummary.',
  ],
  [
    'table with pipes',
    'Table follows.\n\n| Input | Output |\n| --- | --- |\n| `a\\|b` | x\\|y |\n\nContinue.',
  ],
  [
    'inline link',
    'Use [Orders &amp; reports](/orders?view=all#top "Orders").\n\nThanks.',
  ],
  [
    'full reference',
    'Before.\n\n[Read the guide][Guide].\n\n[Guide]: /guide "Help"\n\nAfter.',
  ],
  [
    'collapsed reference',
    'Before\n\n[Setup][]\n\n[setup]: /quick-start\n\nAfter',
  ],
  ['shortcut reference', '[Deploy] and [unknown].\n\n[deploy]: /deploy\n\nEnd'],
  [
    'duplicate references',
    '[Log][where] and ![Screenshot][where].\n\n[where]: /first\n[WHERE]: /second\n\nOwner.',
  ],
  [
    'angle autolinks',
    'Use <https://example.test/help> and <ops@example.test>.\n\nEnd.',
  ],
  [
    'bare autolinks',
    'Report to ops@example.test or www.example.test.\n\nRead https://example.test/help(a).',
  ],
  [
    'local link forms',
    '[Query](?page=2), [Parent](../parent), [Root](/), [Part](#part).\n\n## Part',
  ],
  [
    'image markup',
    '![Results](/files/p-1.png "Results") and ![empty]().\n\nTail.',
  ],
  [
    'attachment filenames',
    'See ![quarter \\[4\\] & totals](/issue-attachments/abc).\n\n👍🏽',
  ],
  [
    'active HTML comment',
    'Before.\n\n<!-- Deployment token goes here. -->\n\nAfter.',
  ],
  ['inline HTML', 'Click <kbd>Ctrl</kbd> then save.\n\nFollow up.'],
  [
    'multiline details',
    'Before.\n\n<details>\n<summary>Trace</summary>\n\n- One line\n\n</details>\n\nAfter.',
  ],
  ['only raw HTML', '<!-- saved by agent -->'],
  [
    'footnote syntax',
    'Reported in production.[^a]\n\n[^a]: Log excerpt.\n\nEnd.',
  ],
  [
    'emoji combining',
    '👩🏽‍💻 Fix the résumé 👍.\n\n- [ ] Refresh 🏳️‍🌈 cache\n- [x] Check 🧪\n',
  ],
  [
    'Arabic',
    '## مشكلة التصدير\n\nتظهر المشكلة عند البحث عن **الطلبات**.\n\n- [ ] أعد المحاولة\n\n[الدعم](/help)',
  ],
  [
    'Hebrew',
    '## תקלה בייצוא\n\nבדקנו *שתי שורות*.\n\n1. פתיחת הקובץ\n2. בדיקת הנתונים\n',
  ],
  [
    'mixed direction',
    'Error ABC في الملف report.csv.\n\n> נתונים חסרים on page 2.\n\nDone.',
  ],
  ['ampersand and NUL', 'Input &amp; output and literal \u0000.\n\nRepeat.'],
  [
    'marks crossing',
    '**Strong *and italic* end** and *italic **and bold** end*.\n\n~~Old `command`~~',
  ],
  ['escaped syntax', 'A \\*literal\\* star, \\[link\\] and `abc` .\n\nEnd.'],
  ['raw code', '~~~sh trace    values\ncp **raw** <file>\n~~~\n\nEnd.'],
  ['setext and rule', 'Summary\n======\n\nBody\n\n---\n\nTail'],
  ['unclosed fence', 'Before\n\n```json\n{"ready": false}\n'],
  [
    'headline after one newline',
    'Status\n# Heading\nText\n> Quote\n- List\n\nEnd',
  ],
  [
    'terminal nested tokens',
    '#### Setup\n\n- Install package\n  > See [notes](/notes)\n  >\n  > Re-run later.\n- [ ] Verify\n',
  ],
  [
    'soft line break',
    'Break only\nfor display in the editor.\n\nThen another paragraph.',
  ],
  [
    'literal check lookalikes',
    '\\[x] here, `[x]` there.\n\n- \\[x] plain\n- [X] task\n  - [ ] child',
  ],
  [
    'indent around heading',
    '  ## indented heading\n \n  Text with leading space\n\n\tterminal\n',
  ],
  [
    'empty links and a neighbor',
    '[](/help) and [][ref]\n\n[]()\n\n[ref]: /docs\n\nKeep',
  ],
  [
    'nested formatting with link',
    '[**Read** more](https://example.test/x) and ~~obsolete *text*~~.\n\nBody.',
  ],
]
