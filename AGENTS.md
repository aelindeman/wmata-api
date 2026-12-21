# WMATA API

This repository is a Typescript package containing an API client for the WMATA (Washington Metropolican Area Transit Authority) API.

Documentation for the WMATA API is available at <https://developer.wmata.com>.

## Development

- Typescript: the main language. Javascript consumers of this library are supported, but no source of this library should be in raw Javascript. Source is stored under `src/`.
- `mise`: tools and environment management. Prefix all other tool commands with `mise exec --`, e.g. `mise exec -- yarn install`. Prefer using Mise tasks for common actions.
- `yarn`: packages. Use `mise run install` to set up the repo and install dependencies.
- `dprint`: formatting. Use `mise run format` to quickly format files.
- `mocha`: unit and integration tests. Use `mise run test` and `mise run test-integration` to run tests.
- `fnox`: secrets. Optional; only used for integration tests. fnox configs are not committed and must configure a `WMATA_API_KEY` environment variable.

## File Structure

- Source code is stored under `src/`.
- Unit tests are stored under `test/` following an identical pattern to `src/` for the files they test.
- Integration tests are stored in `test/integration/`.
- Example client implementations are stored under `examples/`.
