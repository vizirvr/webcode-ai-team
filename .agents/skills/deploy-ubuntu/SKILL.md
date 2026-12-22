---
name: deploy-ubuntu
description: Requirements for the DEPLOY.md guide written at the end of every project: one simple path to deploy this exact site on Ubuntu 22.04 with Nginx, systemd and Let's Encrypt, for a person without server experience. Use in phase 9 (deploy-writer) and when reviewing DEPLOY.md.
---

# DEPLOY.md for Ubuntu 22.04

Write `projects/<slug>/DEPLOY.md` in the project's language, for a person who has never administered a server. Describe the actual finished site (its paths, services, env vars, Node and PostgreSQL versions from the lockfile). It sits next to `output/`, not inside it.

## Format
One installation path. Short numbered steps, copyable command blocks, one or two sentences on what each step achieves. No Docker, Kubernetes, CI/CD or control panels unless requested. systemd for services, Nginx for serving and proxying, Let's Encrypt for HTTPS. Mark every value to replace (`<ДОМЕН>`, `<IP>`), and say whether a step runs on the owner's computer or on the server. For Windows owners, give one file-transfer method (e.g. WinSCP over SFTP) instead of Linux commands on their PC. Never include real passwords or tokens.

## Required steps
1. Prerequisites: Ubuntu 22.04 server, SSH access with sudo, server IP, domain and access to its DNS.
2. Prepare the server and install only what is needed. Node from the official NodeSource or nvm instructions matching the lockfile's engine (not apt's default); PostgreSQL version for Next sites. Verify commands against official docs for Ubuntu 22.04.
3. Upload: which folders go where; build on the server (`npm ci`, `npm run build`). Never upload Windows `node_modules`. Never upload kit files (rules, skills, catalog, reports).
4. DNS: the A record(s), and how to check resolution (`dig +short <ДОМЕН>`).
5. Nginx: the complete site config, where to save it, `nginx -t`, reload. Static Astro: root, caching, 404, the CSP from the starter. Next: reverse proxy to the systemd service, with CSP adapted to Next (nonces), not the Astro one.
6. HTTPS with certbot after DNS resolves; check auto-renewal (`certbot renew --dry-run`). Firewall: allow SSH first, then 80/443; database and app ports stay closed.
7. Services (Next, lead gateway): systemd unit, env file with permissions 600, `systemctl enable --now`, logs with `journalctl -u <service>`.
8. Database (Next): create user and database, apply migrations, back up before every update (`pg_dump`), restore steps.
9. Check: open the site, press the main buttons, submit the form in test mode, check the browser console.
10. Updates and rollback: how to deploy a new version, restart, and return to the previous release. Reverting code does not revert migrations.
11. Troubleshooting: site not opening, 502, DNS/HTTPS, broken scripts or forms. For each: one check and the log location.
