// The real Worker with a stand-in for Workers AI, so tests never use the account's AI allowance.
import worker, { CircuitSageApi as RealApi } from '../index';
import type { Env } from '../env';

const AI = {
  async run(_model: string, input: { messages: { content: unknown }[] }) {
    const asked = JSON.stringify(input.messages[1].content);
    if (asked.includes('FAIL')) throw new Error('3036: daily free allocation used');
    const answer = asked.includes('GARBAGE') ? '{"components": [' : JSON.stringify(asked.includes('mesh analysis') || asked.includes('nodal analysis problem') ? {
      title: 'Divider', description: 'Find V2.', difficulty: 'easy', analysis_method: 'dc_nodal', parameters: null,
      components: [
        { type: 'voltage_source', label: 'V1', value: 10, nodeA: 1, nodeB: 0 },
        { type: 'resistor', label: 'R1', value: 100, nodeA: 1, nodeB: 2 }, { type: 'resistor', label: 'R2', value: 100, nodeA: 2, nodeB: 0 },
      ],
      expected_answers: [{ label: 'V2', value: 5, unit: 'V' }],
    } : {
      components: [{ type: 'resistor', label: 'R1', value: 100, nodeA: 1, nodeB: 0, gain: null }],
      analysisMethod: 'dc_nodal', findWhat: ['V1'], confidence: 0.9, warnings: [], frequency: null,
    });
    return { choices: [{ message: { content: answer } }], usage: { neurons: 12 } };
  },
};

export class CircuitSageApi extends RealApi {
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, { ...env, AI: AI as never }); }
}
export default worker;
