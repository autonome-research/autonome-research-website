---
title: Myceliumd
slug: myceliumd
category: Research workspace
order: 1
summary: A desktop app for researchers to work with artificial intelligence on trusted servers. Encrypted, sandboxed, with common research tool integration available.
status: Beta for macOS
version: 0.1.2 (beta)
license: MIT
icon: /myceliumd-icon.png
source_url: https://github.com/autonome-research/myceliumd
downloads:
  - platform: macOS
    detail: Disk image (.dmg), Apple Silicon, macOS 13 or later
    url: https://github.com/autonome-research/myceliumd-desktop/releases/download/v0.1.2/Myceliumd_0.1.2_aarch64.dmg
  - platform: Linux
    detail: AppImage or .deb package
  - platform: Windows
    detail: Installer (.exe), planned after macOS and Linux
published: true
---
## What you need

Myceliumd does not send your work to anyone's service. It talks to models running on servers you trust, so it needs a way to reach them:

1. **Tailscale**, on your computer and on each server that runs a model. It joins them in a private network that only your devices are on. [Install Tailscale](https://tailscale.com/download), sign in on each machine with the same account, and check that they can see each other ([Tailscale's quick start](https://tailscale.com/kb/1017/install) walks through it).
2. **A Myceliumd node**, on each server that runs a model. It is a small program that tells your computer what the server offers. Its setup instructions will be published here with the source.

Nothing else is installed on your computer: the app carries the part that talks to your servers. On a first launch it opens **Settings, Models**, looks for servers on your Tailscale network, and lists them. Tick the ones to use.

## Installing on a Mac

Open the downloaded disk image and drag Myceliumd to Applications. It is signed and notarised by Apple, and it updates itself: when a newer version is out, the app fetches it and offers to restart.

## Versions

**0.1.2** (beta) is the current download, for Macs with Apple Silicon. Expect rough edges. All versions and their notes are on [GitHub](https://github.com/autonome-research/myceliumd-desktop/releases).
