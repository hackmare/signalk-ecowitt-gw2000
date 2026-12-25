# Tests

Run `npm test` with Node.js 22.12 or later. Use `npm run test:coverage` for coverage.
Unit tests cover sensor parsing, unit conversion and mapping. HTTP integration tests
exercise the plugin against an ephemeral loopback-only gateway, including failed
responses, stale readings, configuration changes and recovery. No physical gateway
or credentials are required.
