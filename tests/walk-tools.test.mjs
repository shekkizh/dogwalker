import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerWalkTools } from '../lib/game/webmcp.ts';

test('leaving a walk releases a held WebMCP input and cancels the remaining steps', async () => {
  const commands = new Map();
  const game = {
    state: { mode: 'playing' },
    keys: new Set(),
    key(key, down) {
      if (down) this.keys.add(key);
      else this.keys.delete(key);
    },
  };
  const original = globalThis.document;
  globalThis.document = {
    modelContext: {
      registerTool(tool) {
        commands.set(tool.name, tool.execute);
      },
    },
  };
  try {
    const unregister = registerWalkTools(game);
    const sequence = commands.get('walk_control_sequence')({
      steps: [
        { keys: ['w'], milliseconds: 10000 },
        { keys: ['e'], milliseconds: 10000 },
      ],
    });
    assert.equal(game.keys.has('w'), true);
    unregister();
    await assert.rejects(sequence, { name: 'AbortError' });
    assert.equal(game.keys.size, 0);
  } finally {
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  }
});
