# MindCare AI 0.4.1

This evaluation release adds a guided sample visit, architecture diagram, screenshots, updated manuals, a deployment checklist and contributor guidance. The verification workflow runs on pushes and pull requests. The launcher and setup script now direct users to a private credential file instead of printing passwords.

Local checks passed on Windows with Node.js 24 and Python 3.15. All 65 tests passed, along with fixture evaluation, lint and a Next.js production build. Browser checks covered a generated patient chart and the Oracle form.

The client audit reported zero findings. The server audit still reported six high and seven moderate findings after compatible fixes. Review the Prisma and ExcelJS dependency trees before deployment. Use generated records for evaluation. Live company connections and clinical effectiveness have not been validated.
