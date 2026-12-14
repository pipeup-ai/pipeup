# Pipeup cloud readiness trial

This trial builds Pipeup on a disposable standard GitHub-hosted Ubuntu worker. It records the actual CPU/RAM/Node configuration and packages the website and browser extensions for review. It does not develop a new feature, call a model API, send SMS, publish a release or change the production site.

## Run and limits

The first run starts when `.github/workflows/cloud-readiness.yml` or this document is pushed on a `cloud/readiness-*` branch. Subsequent manual dispatch requires this workflow to be registered on the default branch. The trial does not require merging it first.

- Standard public-repository runner, Ubuntu 24.04 + Node 24; one readiness run per branch at a time.
- 25-minute job timeout; no retries, paid larger runner, model credentials or publishing permission.
- Actions pinned to commit SHAs; checkout credentials are not persisted.
- Review archive capped at 20 MiB; artifacts expire after two days. Storage beyond the account allowance can still be billed.
- The existing CI workflow runs the core `npm run check`, add-on and extension checks alongside this bundle build. Require both CI and Cloud readiness to pass before calling the trial successful.
- GitHub email completion notifications depend on the triggering user's notification settings; email delivery is not verified by a passing build. An independent progress/stuck-email monitor is a later setup step. SMS is deferred.

## Review the artifact

Download `pipeup-cloud-review` from the successful Cloud readiness run, unzip the GitHub artifact, then extract `pipeup-cloud-review.tar.gz` into a new folder. It contains:

- `machine.json`: the actual runner and exact source commit.
- `site/`: the built Pipeup website and demos, with the separate design catalogue omitted to keep the packet small. Links under `/design/` are not included; use `/extension-test.html` or the Try pages for the baseline product review.
- `extensions/`: Chromium, Firefox and Safari web-extension ZIP files.

For a browser review, serve the extracted `site/` folder with any static server, for example `python3 -m http.server --directory site 4309`, then open `http://localhost:4309/`. This serves the cloud-built files; it does not build or develop Pipeup locally. For Chromium, extract its ZIP and load it unpacked in a separate test profile. The Safari web-extension ZIP is not a signed Mac app or evidence of native Safari installation/UI testing.

The readiness trial produces no feature diff. Existing Git history stays in the repository. The next step is an agreed first-run design brief and verified agent access; that separate development run needs spend/turn/time stops and email alerts wired before unattended use.

## Evidence

The baseline for this workflow is commit `16c15dd4452a760777412ddff7b0bdec76293503`. Its existing core/add-on/extension checks passed in [CI run 49050575310](https://github.com/pipeup-ai/pipeup/actions/runs/49050575310). Only this workflow and its operating notes are changed; the new branch's CI will recheck the same product source in the cloud.
