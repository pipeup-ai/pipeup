# Agent reviews

Status: built, unreleased; requested by the owner on 12 December 2026.

Extend the existing replies file and agents add-on. No endpoint or new identity model. The CLI reads the stable marked block, saves its snapshot and optional quote, computes the create id, sets thread equal to id, then signs. Validate with checkOp before writing. The add-on accepts creates only with AI attribution from a listed key; forbidden operations remain filtered. Tests exercise CLI → file → browser → owner resolve/reopen → agent addressed → headless read, and tampering/unlisted cases.

## Change log
- 2026-12-12: Added agent review path and acceptance coverage.
