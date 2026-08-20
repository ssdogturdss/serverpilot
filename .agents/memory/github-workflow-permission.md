---
name: GitHub workflow permission
description: Connected GitHub OAuth permissions needed to publish GitHub Actions workflow files
---

Repository write access is not sufficient to publish files under `.github/workflows/` through the connected GitHub API; GitHub may return a misleading 404 for the tree or contents operation when the separate workflow permission is absent.

**Why:** The portable repository could be published through the GitHub integration, but the CI workflow was rejected while ordinary repository files succeeded. Reauthorizing the connection did not expose the workflow permission in the returned grant.

**How to apply:** When publishing or updating GitHub Actions from this environment, verify that the connected grant explicitly includes workflow write access before treating a 404 from a tree/contents operation as a missing file or bad path.