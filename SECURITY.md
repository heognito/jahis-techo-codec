# Security

English | [日本語](SECURITY.ja.md)

This library reads medical data from unknown sources. Please report vulnerabilities in private, so that they can be fixed before others learn about them.

## Supported versions

Only the latest version gets fixes. See [Versioning](docs/versioning.md).

| Version        | Supported |
| -------------- | --------- |
| Latest         | Yes       |
| All older ones | No        |

## Reporting

**Do not write about it in public issues, pull requests or discussions.** Use [private vulnerability reporting on GitHub](https://github.com/heognito/jahis-techo-codec/security/advisories/new). Only you and the maintainer can read it. English and Japanese are both fine.

Please include, as far as you know:

- the version of the library, and of Node.js or the browser
- what an attacker could do
- made-up data and steps that show the problem

**Never include data of a real person or from a real QR code.**

## What counts as a vulnerability

- Data that causes an error other than `JahisTcError`, an endless loop, or processing time that grows much faster than the size of the data
- Data that changes objects outside the result, such as `Object.prototype`
- Personal information in an error message or a log
- Data that makes a medicine, amount or date look different from what is written, without a warning
- A value passed to `encode()` that creates a record or field nobody asked for
- Unexpected content in the published npm package, or a way to change it

These do not count, but some are welcome as a normal issue:

- A payload that is slow or needs much memory only because it is huge. The application has to limit the size
- An application that shows texts from the result without escaping them
- False information in a QR code that is written correctly. The library cannot tell who made it
- A vulnerability in a development tool that does not affect the published package

## What happens next

```mermaid
flowchart LR
    report[Private report] --> check[Reproduce and assess]
    check -->|vulnerability| fix[Fix in private,<br>with a test]
    check -->|not a vulnerability| answer[Explain, or open<br>a normal issue]
    fix --> release[Release a new version]
    release --> publish[Publish the advisory]
```

1. The maintainer tries to reproduce the problem and answers in the report. This is a personal project, so it can take some time.
2. The fix is prepared in private and gets a test that would have found the problem.
3. A new version is released, and `npm deprecate` marks the affected ones.
4. A GitHub Security Advisory is published with the affected versions, the impact and what to do. If the problem could have led to wrong medical data being stored, it says how to find such data.
5. You are credited if you wish. There is no bounty.

Please wait with your own publication until the fixed version is out. If you get no answer for 90 days, you are free to publish.

## Dependencies

There are no runtime dependencies. For development tools, `npm audit` runs in CI and stops a release at the level "high" or above. Such a finding is fixed by an update. If there is none yet, the maintainer checks whether the published package is affected and decides whether to wait.
