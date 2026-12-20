import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rewriteValidationSource } from '../../packages/UI/scripts/codemods/use-validation.lib.ts'

function migrate(source, filename = 'Example.vue') {
  const result = rewriteValidationSource(source, filename)
  const again = rewriteValidationSource(result.code, filename)
  assert.equal(again.code, result.code)
  assert.deepEqual(again.edits, [])

  return result
}

test('renames auto-imported useArk, useZod, useValidationResult and result types in Vue SFCs', () => {
  const source = [
    '<script setup lang="ts">',
    'const { validation } = useArk({ schema, state })',
    'const { validate } = useZod({ schema: zodSchema, state })',
    'const group: ReturnType<typeof useValidationResult> = useValidationResult({ scope: "answers" })',
    'const meta: IArkResult | IZodNewResult | undefined = undefined',
    '</script>',
    '<template><div>useArk</div></template>',
  ].join('\n')

  const { code, edits } = migrate(source, 'Form.vue')
  assert.equal(edits.length, 6)
  assert.equal(code, [
    '<script setup lang="ts">',
    'const { validation } = useValidation({ schema, state })',
    'const { validate } = useValidation({ schema: zodSchema, state })',
    'const group: ReturnType<typeof useValidation> = useValidation({ scope: "answers" })',
    'const meta: ValidationMeta | ValidationMeta | undefined = undefined',
    '</script>',
    '<template><div>useArk</div></template>',
  ].join('\n'))
})

test('updates and merges explicit composable imports in TypeScript files', () => {
  const source = [
    'import { useArk } from \'../../app/composables/useArk\'',
    'import { useZod } from \'../../app/composables/useZod\'',
    'import { useValidationResult } from \'../../app/composables/useValidationResult\'',
    'import type { IArkResult } from \'../../app/composables/useArk\'',
    '',
    'export function setup(meta: IArkResult) {',
    '  useArk()',
    '  useZod()',
    '  useValidationResult({ scope: \'s\' })',
    '  return meta',
    '}',
  ].join('\n')

  const { code } = migrate(source, 'form.ts')
  assert.equal(code, [
    'import { useValidation } from \'../../app/composables/useValidation\'',
    'import type { ValidationMeta } from \'../../app/composables/useValidation\'',
    '',
    'export function setup(meta: ValidationMeta) {',
    '  useValidation()',
    '  useValidation()',
    '  useValidation({ scope: \'s\' })',
    '  return meta',
    '}',
  ].join('\n'))
})

test('leaves useZodOld, property keys, member accesses and shadowed locals untouched', () => {
  const source = [
    'const legacy = useZodOld({ schema })',
    'const config = { useArk: true, useZod: false }',
    'const value = config.useArk',
    'function useValidationResult() { return null }',
    'useValidationResult()',
  ].join('\n')

  const { code, edits } = migrate(source, 'legacy.ts')
  assert.equal(code, source)
  assert.deepEqual(edits, [])
})
