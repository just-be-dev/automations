# @just-be/hub-app (vendored)

A copy of `packages/hub-app` from the hub repo (commit `6b67d42c98ffa9386deeaff423b340c7163dcf35`), without its tests: how an app framed by hub.just-be.dev offers capabilities (the hub's `docs/frames.md`). It's vendored for the prototype so it resolves the studio's own `effect`. Replace it with the published package once it has a home, and don't edit it here: change it in the hub and copy it again.

Its peer range is `effect ^4.0.3` while this repo pins 4.0.1; the package's own tests pass against 4.0.1.
