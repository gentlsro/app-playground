# Project conventions

When writing or materially editing code, read and follow
[code standards](.agents/skills/code-standards/SKILL.md).
For any code in the packages (UI, Utilities, ExtendedUI), also read
[Vapor migration conventions](.agents/skills/code-standards/vapor.md): the
packages compile as VDOM for now, but their code must stay usable by Vapor.

This is a standalone Nuxt application. UI and Utilities are reusable Git
submodules; preserve existing changes in each checkout and keep imports directed
from the application to UI to Utilities. Tooling runs from this root.

Use Lucide for new static icons, for example `i-lucide:search`. Reserve Material
Symbols for filled or specialized glyphs, VSCode Icons for file formats and
Emojione for flags. For names supplied at runtime use `IconRenderer`. Keep the
four-collection convention local to this repo. Run `bun run test:run tests/nuxt/layer-icons.spec.ts`
when changing icons or their dependencies.

When completing a new playground example, register it so it appears once in
the appropriate navigation group (`app/constants/registry`). Keep one navigation
entry per example: put variants in the page's presets or query parameters, not
in the navigation. Verify its localized link before reporting the example ready;
do this automatically.

Run `bun run catalog Checkbox` or `bun run catalog useSearching` with the
registered name for component contracts, utility signatures and source paths.
Use `bun run catalog --search "file upload"` to find APIs by task. See the
[API catalog](docs/component-catalog.md) for examples and drift checks.
Use `bun run catalog --recipes` for tested workflows. Read a recipe's notes
with `bun run catalog --recipe ui/remote-list`, then add `--code` for the Vue
source. Look up the names in `apis` for current contracts.
Edit inherited dependencies in the first layer that declares them and run
`bun run deps:sync`. Review removals manually. After changing Nuxt integration
or layer dependencies, run `bun run test:consumers` and
`bun run test:consumers:packed` (the npm packages). For changes to layer
resolution, also run `bun run test:consumers:candidate`. See the
[release checks](docs/testing.md#layer-release-checks) for Git pins.

When a task changes the UI, include screenshots from the running app in the
final response. Capture the same state before and after when that helps show
what changed.
