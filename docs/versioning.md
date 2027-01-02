# Versioning

English | [日本語](versioning.ja.md)

This library follows [Semantic Versioning](https://semver.org/). The first public version is `1.0.0`.

## What the public API is

- Everything exported from `jahis-techo-codec` (`src/index.ts`): functions, types, and warning and error codes
- The meaning of the values, and the conditions for warnings and errors
- The supported versions of Node.js

`jahis-techo-codec/experimental` is **not** part of it. It can change or disappear in a MINOR version, and the changelog says so. When it has proven itself, it moves to the main entry point in a MINOR version.

These can change at any time as well: headings and other texts in Japanese, error messages, the order of warnings, internal modules, and everything in the repository that is not in the package.

## Which number to raise

| Change                                                               | Number |
| -------------------------------------------------------------------- | ------ |
| Remove or rename something, or change the type or meaning of a value | MAJOR  |
| Return `null` or throw where a correct value was returned before     | MAJOR  |
| Drop a version of Node.js                                            | MAJOR  |
| Add a function, a property, or a warning or error code               | MINOR  |
| Change or remove something experimental                              | MINOR  |
| Support a new version of the specification                           | MINOR  |
| Read data that was reported as unreadable before                     | MINOR  |
| Correct a value that was read against the specification              | PATCH  |
| Improve performance, or change documents that are in the package     | PATCH  |
| Change only tests, CI or development documents                       | None   |

- If several apply, raise the highest one.
- When a wrong value of a medicine is corrected, the changelog says so clearly, because stored data may be wrong too.
- The version of the library has nothing to do with the version of the specification.

## Compatibility of new features

A new feature must always keep forward compatibility. A feature that cannot do so is not added in a MINOR version.

- **Forward: older versions can read what newer ones write.** Every version with the same MAJOR number can read a `payload`, joined data, and data from `encode()` that a newer one returned. An older version reads the parts it knows, and reports the rest with a warning. So the library never adds marks or fields of its own to the data.
- **Backward: code for an older version keeps working.** Within the same MAJOR number, existing functions accept the same arguments, and existing values keep their meaning. A new option is optional, and without it nothing changes.
- **Values can be added.** Applications have to ignore properties they do not know, and have a default case for new warning and error codes.

Each new feature comes with a test for this, and its pull request says how compatibility is kept.

## Supported versions

- Only the latest version gets fixes. There are no branches for older versions.
- Node.js versions are supported until their end of life. Dropping one is a MAJOR change, so it is combined with other changes of that kind.
- Data of older versions of the specification stays readable. Pharmacies go on using them for years.

## Deprecation

Before something is removed, it is marked with `@deprecated` in a MINOR version, and the changelog names the replacement. It is removed in the next MAJOR version at the earliest.

## Tags and pre-releases

- Tags have the form `v1.2.3`. A tag that was pushed is never moved, and a version that was published is never replaced. Mistakes are fixed with a new version.
- A pre-release has the form `1.3.0-rc.1` and is published to npm with the tag `next`.
- The version in `package.json` changes only in the commit of a release. See [Releasing](releasing.md).
