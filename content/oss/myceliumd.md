---
title: Myceliumd
slug: myceliumd
category: Research workspace
order: 1
summary: A desktop app for researchers to work with artificial intelligence on trusted servers. Encrypted, sandboxed, with common research tool integration available.
status: In development
version: 0.1.0 (pre-release)
license: MIT
icon: /myceliumd-icon.png
source_url: https://github.com/autonome-research/myceliumd
downloads:
  - platform: macOS
    detail: Disk image (.dmg), macOS 13 or later
  - platform: Linux
    detail: AppImage or .deb package
  - platform: Windows
    detail: Installer (.exe), planned after macOS and Linux
published: true
---
## What you need

Myceliumd does not send your work to anyone's service. It talks to models running on servers you trust, so it needs a way to reach them:

1. **Tailscale**, on your computer and on each server that runs a model. It joins them in a private network that only your devices are on. [Install Tailscale](https://tailscale.com/download), sign in on each machine with the same account, and check that they can see each other ([Tailscale's quick start](https://tailscale.com/kb/1017/install) walks through it).
2. **A Myceliumd gateway**, on your computer. It is a small program that finds the models your servers offer over that private network and gives the app one local address to ask. Its setup instructions will be published here with the source.

Without a gateway the app opens, but has no model to ask.

## Versions

**0.1.0** is in development. Release notes will appear here with the first download.
