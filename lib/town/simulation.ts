// The map reads town-state directly and loads actions on the first command.
// Keep this synchronous simulation entry point for callers that need both.
export * from './town-state.ts';
export { applyAction } from './actions.ts';
