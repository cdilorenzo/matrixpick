# Contributing to MatrixPick

Thanks for helping improve MatrixPick. Keep changes focused on the static generator and preserve its offline, dependency-light design.

## Development

1. Make changes under `src/` and update generated files with `node build.mjs`.
2. Run `node build.mjs --check`, `node --test tests/generator.test.mjs` and `python tests/test_samples.py`.
3. If browser behavior changes, run `python tests/browser.py`.
4. Validate workflow YAML with actionlint when workflows or generated output change.

## Pull requests

Explain the user-facing behavior, include focused tests for fixes, and do not edit generated files without updating their source. Keep workflow permissions minimal and pin third-party actions to reviewed commits.
