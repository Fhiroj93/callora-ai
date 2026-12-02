# Security policy

## Supported releases

Security fixes should be applied to the current default branch. This project is under active development and does not currently publish a formal release support matrix.

## Reporting a vulnerability

Please do not report credentials, customer data, phone numbers, recordings, transcripts, or an exploitable vulnerability in a public issue. Contact the repository owner privately through GitHub to coordinate a report. Include a concise description, affected area, and steps to reproduce using synthetic data. Do not include live API keys or customer records.

## Before publishing or deploying

- Keep `OMNIDIM_API_KEY` in a server-side secret store; never put it in browser-exposed variables or committed files.
- Confirm local `.env` files and exported customer data are excluded from version control.
- Rotate any key that may have entered Git history or logs.
- Keep the app private until authentication and authorization protect its server functions.
- Use synthetic examples in issues, screenshots, tests, and documentation.
