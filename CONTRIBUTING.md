# Contributing to MindCare AI

Create a branch from main. Follow the root README for setup, then reproduce the issue using only generated records. For a new adapter, document how it authenticates, maps entities and handles a failed refresh. For model changes, explain the data split, evaluation limits and consent behavior.

Run npm run verify from the project root. Include a regression test for changed behavior and describe the results in your pull request. For UI changes, include a screenshot with invented data. Review git diff --cached before committing. Keep credentials, databases, generated sample files and local logs out of the change.

Submit a pull request explaining what changed and how a reviewer can reproduce it. Follow [security reporting](SECURITY.md) for vulnerabilities.
