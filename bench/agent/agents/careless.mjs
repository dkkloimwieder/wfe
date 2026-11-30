export default function careless({ turn }) {
  switch (turn) {
    case 0:
      return { method: 'query', selector: { kind: 'field' } }
    case 1:
      return {
        method: 'act',
        targetId: 'form/project/field/name',
        action: 'set',
        args: false,
      }
    case 2:
      return { method: 'snapshot' }
    case 3:
      return {
        method: 'actBatch',
        steps: [
          {
            id: 'late',
            targetId: 'form/project/field/active',
            action: 'set',
            args: true,
            options: { revision: 0 },
          },
          {
            id: 'skip',
            targetId: 'form/project/action/save',
            action: 'submit',
            dependsOn: ['late'],
          },
        ],
      }
    case 4:
      return {
        method: 'act',
        targetId: 'form/project/field/password',
        action: 'set',
        args: 'Replace this password',
      }
    default:
      return null
  }
}
