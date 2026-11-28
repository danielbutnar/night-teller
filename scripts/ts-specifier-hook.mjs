// Loaded only by scripts/accept.mjs, before it imports anything from src/ (spec: account-join, task 10.2).
// The files under src/ import each other with `.js` specifiers; Node's type stripping does not
// turn such a specifier into the `.ts` file beside it. This resolve hook does: a relative `.js`
// specifier that is not found is retried with `.ts`. Every other specifier is left alone.
import { registerHooks } from 'node:module';

export function mapJsToTs(specifier, context, nextResolve) {
  try {
    return nextResolve(specifier, context);
  } catch (error) {
    const relative = specifier.startsWith('./') || specifier.startsWith('../');
    if (error?.code === 'ERR_MODULE_NOT_FOUND' && relative && specifier.endsWith('.js')) {
      return nextResolve(`${specifier.slice(0, -3)}.ts`, context);
    }
    throw error;
  }
}

registerHooks({ resolve: mapJsToTs });
