# MindCare AI

## Unreleased

Updated the server dependency tree and replaced ts-node-dev with Node watch mode. The ExcelJS and Prisma configuration overrides are pinned in server/package.json. Recheck workbook imports and client generation when updating these packages. Both npm audits reported zero known vulnerabilities on December 19, 2026.

## 0.4.1

This evaluation release adds a guided sample visit, architecture diagram, screenshots, updated manuals, a deployment checklist and contributor guidance. The verification workflow runs on pushes and pull requests. The launcher and setup script now direct users to a private credential file instead of printing passwords.

Local checks passed on Windows with Node.js 24 and Python 3.15. All 65 tests passed, along with fixture evaluation, lint and a Next.js production build. Browser checks covered a generated patient chart and the Oracle form.

The client audit reported zero findings. The server audit still reported six high and seven moderate findings after compatible fixes. Review the Prisma and ExcelJS dependency trees before deployment. Use generated records for evaluation. Live company connections and clinical effectiveness have not been validated.
