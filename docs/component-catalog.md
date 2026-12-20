# Component and utility catalog

Run commands from the Nuxt host root. Use `bunx nuxt prepare` first and
repeat it after changing layer registration or auto-imports.

```sh
bun run catalog Btn
bun run catalog Kanban
bun run catalog List useSearching notify
bun run catalog useSearching
bun run catalog --search "form validation"
bun run catalog useValidation
bun run catalog ValidationOptions SchemaValidation ExtendedError ValidationPath
bun run catalog --search "file upload"
bun run catalog 'shared/utils/$t#$t'
```

Lookups ignore case. A single name returns one JSON object. Multiple names
return an array in request order and share a single TypeScript compiler run.
For validation helpers the `contracts` field includes the TypeScript declarations
for the options, result, field metadata and their supporting aliases. Run
`bun run catalog ValidationPath FieldKey PreviousDepth` to see how typed paths
are built. These declarations describe the API and may include private helpers.
Explicit keywords rank ahead of matches in props or recipes.
Search matches every word against names, descriptions, keywords, prop names
and utility signatures. Use the returned `lookup` to distinguish same-named APIs.
For collisions between utilities, a bare name prefers a unique host auto-import.
Use the component source path or the qualified helper lookup when ambiguous.

## Find a tested workflow

Start with `bun run catalog --recipes` for a short list of tasks. Add a
quoted query to match all its words. These lookups skip the TypeScript
program and read the installed examples directly.

```sh
bun run catalog --recipes "remote list"
bun run catalog --recipe ui/remote-list
bun run catalog List
bun run catalog --recipe ui/remote-list --code
bun run catalog --recipe ui/ark-form --code
```

Read `notes` for assumptions, including the expected server response.
Look up the names in `apis` to check props, events or signatures. The
`--code` flag writes only the Vue source to stdout. Regular `--search`
results also link to relevant recipe IDs in `recipes`.

- [Local search](../packages/Utilities/recipes/indexed-search.vue) reuses the same Fuse index across keystrokes.
- [Validated form](../packages/UI/recipes/validated-form.vue) uses Zod and `validationPath` with text, selection and file fields. Try it under Form → Mixed field validation.
- [ArkType form](../packages/UI/recipes/ark-form.vue) validates nested address fields in a named scope and reads message strings with `validation.validate()`.
- [Remote List](../packages/UI/recipes/remote-list.vue) passes an abort signal to a customer endpoint. Supply that endpoint in your host.
- [Kanban](../packages/ExtendedUI/recipes/kanban-fields.vue) maps custom column IDs, labels and card ranks.

## In another Nuxt project

The CLI ships with Utilities. Add a script in the host's `package.json`,
adjusting the path to the checkout. See the [Utilities setup](../packages/Utilities/README.md#api-catalog).
The playground wrapper adds descriptions, keywords and links to local pages.
Other projects use the layer sources and packaged examples directly.

```json
{
  "scripts": {
    "catalog": "bun libs/Utilities/scripts/catalog.mjs"
  }
}
```

### Including another layer

The CLI discovers prepared `#layers/<name>` aliases. To participate, declare
the matching name and parent layer names in the layer's `package.json`.

```json
{
  "name": "@example/brand",
  "gentl": { "nuxtLayer": { "name": "brand", "extends": ["ui"] } }
}
```

This metadata describes the catalog. Keep the actual Nuxt layer registration
in `nuxt.config.ts`. Static defaults come from `app/ui-config.ts` unless
`gentl.nuxtLayer.configFile` specifies another path. A component sees its own
layer's defaults and those of declared parents. An override in a child layer
does not change the parent's catalog entry.

To contribute a recipe, put a Vue file outside `app/`, for example
`recipes/remote-list.vue`, and declare it in `recipes/index.json`.

```json
{
  "remote-list": {
    "description": "Search the customer directory.",
    "apis": ["List"],
    "keywords": ["server search"],
    "notes": ["Replace the example endpoint with your customer API."]
  }
}
```

The ID combines the layer name and the kebab-case file stem. A host with
`brand/remote-list` and `ui/remote-list` can use both independently.
Add a mounted test for the Vue file in `tests/nuxt/catalog-recipes.spec.ts`.
Run `bun run test:run tests/nuxt/catalog-recipes.spec.ts` and
`bun run test:consumers` to exercise the examples and typecheck them in clean hosts.

## Reading results

- `propDetails` contains authored types, required flags, available documentation
  and static `defaultExpression` strings. These are source expressions before
  host overrides. The command never evaluates project config. Inspect
  `configKey` in the host's `app/ui-config.ts` for overrides.
- `ui` distinguishes class strings, callbacks and style objects. `uiCallbacks`
  gives the declared signatures. Follow `declarations` for referenced types.
- `models` includes explicit Vue models and prop/event pairs such as `search`
  and `update:search`. `slots` combines declared slots and static outlets.
  `eventSignatures` maps each typed event to its payload signatures.
  `exposed` includes explicit keys and methods returned by exposure helpers.
  Check `unresolved` for spreads, dynamic slots and runtime declarations
  requiring source inspection.
- Each participating layer contributes callable and constructable TypeScript
  exports from `app/composables`, `app/functions`, `app/utils`, `shared/utils`
  and explicitly auto-imported modules. `signatures` includes overloads and
  uses `new` for constructors.
  `autoImport` reflects the prepared Vue app. For explicit imports use
  `exportName` and `importFrom`. Confirm client or server context in the source.
- `usage` is a curated snippet where available. `example` links to an existing
  playground page. The catalog also includes internal components. Source paths
  are relative to the host root.

## Maintaining the catalog

Run `bun run catalog` to write the ignored version 2 index to
`generated/components.json`. Check `unresolvedExports` for auto-imports whose
types could not be determined. These also produce a warning on stderr.

```sh
jq '.components[] | select(.example and (.models | index("search"))) | {name, example}' generated/components.json
```

Edit a layer's `catalog.json` to add examples or search terms. Run
`bun run test:catalog` after API, registry or generator changes. It rebuilds
the index, checks lookup results and links, compiles Vue examples, and compares
the generated sections of each package's `AGENTS.md` against the catalog.
After reviewing intentional changes, run `bun run catalog:guides` from the
playground to refresh just those sections. The digest covers extracted
contracts and snippets. Run `bun run test:run tests/nuxt/catalog-examples.spec.ts`
to mount the curated examples and exercise their behavior. Run `bun run test:consumers` to verify standalone
hosts with each combination of layers.
