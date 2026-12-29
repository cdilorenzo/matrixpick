# MatrixPick

**[Open the live generator](https://cdilorenzo.github.io/matrixpick/)** · [See the generated example](examples/services.yml)

GitHub Actions `workflow_dispatch` has checkboxes, but no native multi-select input that can directly drive a dynamic job matrix. MatrixPick turns a short target list into a ready-to-commit workflow with reusable checkbox groups, de-duplicated targets and one matrix job per selected target.

It runs entirely in the browser: no backend, account, build step or third-party action is required. The interface is available in English and German.

## Try it in a minute

Open the [live generator](https://cdilorenzo.github.io/matrixpick/), or open [docs/index.html](docs/index.html) locally. The generator runs entirely in the browser.

Start with these two lines.

```text
Webshop = api, web, payments
Mobile = api, ios, android
```

| Checkboxes | Matrix targets | Preview jobs after planning |
| --- | --- | ---: |
| Webshop | api, web, payments | 3 |
| Mobile | api, ios, android | 3 |
| Webshop and Mobile | api, web, payments, ios, android | 5 |
| None | Planning fails with a message | 0 |

The overlapping service `api` runs once. Each line defines a checkbox. A line with a single target works too. Target IDs are case-sensitive. If your existing workflow accepts a comma-separated input, use **Copy CSV** to get the current selection.

## Try it in GitHub Actions

1. Save the generated YAML as a new file under `.github/workflows/` in a test repository. Review and merge it into the default branch. This repository already includes the [services example](.github/workflows/preview.yml).
2. Open **Actions → MatrixPick preview → Run workflow** and tick the desired checkboxes. All checkboxes start unchecked. A browser preview never changes those defaults.
3. Inspect the planning job and the matrix jobs. The sample prints each target on an Ubuntu runner. It does not check out code or deploy anything. Runner time may count towards your plan.

## GitHub Pages

The repository includes a pinned Pages workflow that publishes the static `docs/` site to `https://cdilorenzo.github.io/matrixpick/` after it is merged to `main`. Enable **Settings → Pages → Source: GitHub Actions** when the repository is ready to become public.

## Use it in your own workflow

The `plan` job makes two outputs available to dependent jobs. See the [complete generated example](examples/services.yml).

| Output | How to use it |
| --- | --- |
| `needs.plan.outputs.targets` | Read the JSON list with `fromJSON` in the matrix definition. |
| `needs.plan.outputs.csv` | Pass the list through an environment variable to a step that accepts comma-separated target names. |

Keep the declared inputs, matching group mapping and planning job together. Adapt the preview steps to your project's test command. Keep dynamic values in environment variables and quote variables in shell commands. Review required permissions and existing API or CLI callers before replacing any existing workflow. Changing a label can change the input ID.

## Limits

- GitHub permits [25 top-level manual inputs](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onworkflow_dispatchinputs). Count existing fields too. One group uses one field.
- This version supports up to 64 distinct targets. Targets can contain ASCII letters, numbers, dots, underscores, hyphens and slashes. Group labels may contain spaces. Use 1–60 characters and start with a letter or digit.
- The generator skips duplicate targets in their first-seen order. A maximum of four preview jobs run at once. The sample names in [OSHI](examples/oshi.yml) and [Meteor](examples/meteor.yml) illustrate platforms and suites. All preview jobs simply print the names on Ubuntu.
- The generator sends no project data to a service. Editing another sample preserves a custom draft in the current page until a reload. The generated YAML contains the target list in plain text.

## Development

Edit the files under `src/`. A stock Node.js installation (tested with Node 24) builds the single-page file, all three sample workflows and the manual preview workflow.

```sh
node build.mjs
node build.mjs --check
node --test tests/generator.test.mjs
```

For the Python selector tests use Python 3.9+ with PyYAML. The optional browser tests require Playwright and Chromium.

```sh
python -m pip install PyYAML==6.0.3
python tests/test_samples.py
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

The Python tests execute the reviewed selector steps for 2,368 combinations, including empty selections. If you intentionally change the YAML, review the generated files before updating the sample checksums in the test. The browser test checks downloads, validation, language switching, sizing and local-only behaviour. The check workflow runs the build comparison, Node tests and Python selector tests.

## End-to-end GitHub Actions integration

The integration fixture is generated from the same parser and workflow generator used by the UI:

```sh
node tests/integration-fixture.mjs
node tests/github-integration.mjs
```

Run the second command on an isolated branch after pushing it. It dispatches the generated workflow on GitHub-hosted runners and compares the executed matrix job names with targets resolved by `resolveSelection`. It covers single and overlapping selections, special target characters, a single-target group, default unchecked inputs and the empty-selection failure. Invalid syntax, the 25-input and 64-target limits remain generator validation cases; exclusions are not supported by this version.

Optional local lint check with actionlint 1.7.12 or later.

```sh
actionlint .github/workflows/check.yml .github/workflows/preview.yml .github/workflows/integration-preview.yml .github/workflows/pages.yml examples/services.yml examples/oshi.yml examples/meteor.yml
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the focused development and pull request workflow. MatrixPick is intentionally static and dependency-light; keep generated files in sync with `node build.mjs`.
