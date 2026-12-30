# dotfiles

Dotfiles, bootstrapped with [`mise`](https://mise.jdx.dev/).

## Setup

The public installer works without signing in to GitHub. For unattended
installs, run

```sh
curl -fsSL https://install.morganson.me |
  sh
```

Optionally use a different GitHub username and dotfiles repository:

```sh
curl -fsSL https://install.morganson.me |
  GITHUB_USER="your_github_user" sh
```

The value is used only for this installation. Without it, the installer adopts
the `jasonmorganson/dotfiles` repository.

### Setup with GitHub authentication

To configure Git identity and fetch public SSH signing keys during bootstrap,
install Git and follow [mise’s authenticated setup](https://mise.jdx.dev/bootstrap/setup.html#install-and-authenticate)
instead of running the installer above. Sign in with the account you use for commits.

```sh
curl -fsSL https://mise.run | sh
export PATH="$HOME/.local/bin:$PATH"
mise exec gh@latest -- gh auth login --hostname github.com --git-protocol https --web
mise exec gh@latest -- gh auth setup-git --hostname github.com
mise bootstrap --adopt jasonmorganson/dotfiles
```

For a fork, replace `jasonmorganson/dotfiles` with your repository.
Leave `GITHUB_USER` unset to derive Git identity from the signed-in account.

If you already installed the dotfiles, sign in and refresh your identity
without repeating adoption.

```sh
gh auth login --hostname github.com --git-protocol https --web
gh refresh-identity
```

## Layout

This is a global mise configuration repository. `mise bootstrap --adopt` clones
the repository root into `${XDG_CONFIG_HOME:-$HOME/.config}/mise`; with the
default XDG configuration, that is `~/.config/mise`.

`config.toml`, `conf.d/`, `.mise/tasks/`, `mise.lock`, and
`miserc.toml` are therefore kept at this repository's root. `.mise/tasks/` holds
the test suite. Git tasks live in `conf.d/git/tasks/git/` and are available
from any working directory after adoption.

Each folder under `conf.d/` groups related tools, aliases, environment
variables, and dotfiles. For example, `grep/` pairs ripgrep with its `ag`
alias, `mise/` defines the `dotfiles` command, and `shell/` configures the
login shell. Individual dotfile sources resolve from their fragment. Shell
groups resolve from the adopted configuration's `conf.d` directory.
`conf.d/xdg/mise.toml` sets the five XDG roots. `conf.d/path/mise.toml`
controls executable precedence. It loads before the XDG fragment, so it
uses `~/.local/bin` directly and Mise's built-in `xdg_data_home` for tool bins.

## XDG defaults

Bootstrap installs the pinned [xdg-shinobi fork](https://github.com/jasonmorganson/xdg-shinobi/tree/v0.6.0)
from prebuilt GitHub releases. Run `mise run xdg:audit` to inspect your home.
Mise installs [mise-xdg](https://github.com/jasonmorganson/mise-xdg) from the
tag pinned in `conf.d/xdg/mise.toml`. Review the mappings before upgrading.
The plugin sets 161 application paths. npm looks for its
optional initialization script at `$XDG_CONFIG_HOME/npm/config/npm-init.js`.
The plugin sets Bash completion
to `$XDG_CONFIG_HOME/bash-completion/bash_completion` and Python history to
`$XDG_STATE_HOME/python_history`. Interactive Bash keeps its own history at
`$XDG_STATE_HOME/bash/history` without exporting `HISTFILE` to child shells.
With `tools = true`, Mise runs the plugin after adding tools to PATH. The plugin
calls `xdg-shinobi --export-env --format json --resolve` and returns no defaults
until the binary is installed. Existing files stay in place. Review history paths before
moving old history files into the new locations.

On macOS, `mise bootstrap` manages the per-user LaunchAgent
`dev.mise.xdg-shinobi`. It runs `xdg-shinobi --apply-launchd` when loaded
and at login. This publishes the resolved catalog to apps started later
in the login session, including apps that never activate Mise. Review
`xdg-shinobi --export-env --format json --resolve` before enabling it.
These settings can change where apps look for configuration and credentials.

Check `mise bootstrap macos launchd-agents status` and
`launchctl getenv NPM_CONFIG_CACHE`. After changing paths or updating the
catalog, run `mise exec -- xdg-shinobi --apply-launchd` to refresh the session.
Restart apps that were already running at login. Apps that clear their
environment may still use their own defaults. To clear a retired variable,
use `launchctl unsetenv NAME` or sign out and back in.

If Mise reports that the installed plugin differs from the pinned tag, check
`mise plugins ls --urls` first. For a managed checkout with no local edits,
run `mise plugins install --force xdg` from the adopted configuration, then
`mise install --locked github:jasonmorganson/xdg-shinobi`. Open a new shell
and run `mise exec -- xdg-shinobi --version` to verify the exporter.

Mise leaves `GNUPGHOME` and `TERMINFO_DIRS` to the caller. If a machine
stores keys in `$XDG_DATA_HOME/gnupg`, set `GNUPGHOME` locally before
updating to keep using that keyring. With no override, GnuPG normally
uses `~/.gnupg`. The generated `TERMINFO` still points to the user database.

Mise defaults `KUBECONFIG` to `$XDG_CONFIG_HOME/kube/config` and respects
an existing file path or colon-separated list. npm keeps logs under its
cache by default. pip and Python choose their own cache and user install
locations. Existing files stay in place.

Mise manages GitHub SSH over port 443 in `~/.ssh/config`. A separate
managed block preserves both known-hosts files and macOS Keychain support.
Keep personal entries outside both blocks. After bootstrap, older installs
can retain the legacy `Include ~/.config/ssh/*.conf` line. Check for local
overrides before retiring the old `github.conf` and `mac.conf` copies.

SSH uses the terminal type supplied by the client for interactive sessions.
After updating an existing installation, check `~/.config/ssh/term.conf`.
If it contains only the old `Host *` rule setting `SetEnv TERM=xterm-256color`,
rename it to `term.conf.bak` outside the `*.conf` include pattern. Preserve
any local edits and review host-specific overrides separately.

## Portability boundary

The adopted mise runtime—root configuration, `conf.d/`, `.mise/tasks/`,
and `mise.lock`—contains no personal-identity defaults. Repository owners identify public
dependencies. The [gh-refresh-identity extension](https://github.com/jasonmorganson/gh-refresh-identity)
derives Git identity and signing
keys from the authenticated `gh` user when available. Run
`gh refresh-identity` after signing in to refresh both. Use
`gh refresh-identity --user LOGIN` to override `GITHUB_USER` and the signed-in
account. Each refresh replaces `$XDG_CONFIG_HOME/git/user` (default
`~/.config/git/user`) and the entire
`~/.ssh/allowed_signers` file, clearing the latter if GitHub returns no keys.

Each bootstrap installs or upgrades the extension with
`gh extension install --force jasonmorganson/gh-refresh-identity` before
running `gh refresh-identity`. To update the extension independently,
run `gh extension upgrade refresh-identity`.

The installer, hosted installation endpoint, and site documentation are
distribution assets for this repository and intentionally retain the
`jasonmorganson/dotfiles` and `morganson.me` references.

## Usage

Pull the latest dotfiles and reapply the machine configuration:

```sh
dotfiles
```

`install.sh` installs `mise` to its standard user-local path, adds it to
`PATH`, then runs `mise bootstrap --adopt jasonmorganson/dotfiles`. Set
`GITHUB_USER` to adopt another owner’s fork. On subsequent runs, use
`dotfiles` (`mise bootstrap --update`) to fast-forward the adopted checkout
and reapply the configuration. Both commands use mise’s default prompts.

Run `mise status` for an offline summary of
the current directory’s configuration, installed and missing tools, tasks
and lockfiles. Run it from your home directory to check the adopted setup.

The installer and the `dotfiles` alias leave conflicting dotfiles for review.
Use `mise bootstrap --dry-run` to inspect pending changes. Mise merges
only `credHelpers["ghcr.io"]` into `~/.config/docker/config.json`.
Docker retains its registry logins, other helpers and current context.
Mise sets `DOCKER_CONFIG` to the XDG directory and leaves `~/.docker` untouched.
Mise 2026.12.7 requires a literal target for JSON merges. With a custom
`XDG_CONFIG_HOME`, the merge still targets `~/.config/docker/config.json`.
The custom Docker directory remains untouched.

Bootstrap requires mise v2026.12.12 or newer. On macOS, it installs the Xcode
Command Line Tools before packages when they are missing; this may require sudo.
Preview Git settings changes
with `mise bootstrap settings apply git --dry-run`.
Git reads `~/.config/git/includes`, a Mise template that points to GitAlias
under the Mise data directory and profiles under `$XDG_CONFIG_HOME/git`.
Bootstrap replaces the global include list and clears the previous conditional
lists for `~/` and `/workspace/`. Keep additional profile includes in
`conf.d/git/includes`. Reapply dotfiles after changing the configuration or
data root. Existing identity files stay in place.

Bootstrap generates `$XDG_CONFIG_HOME/git/ignore` with gitnr using GitHub’s global
`mise`, `macOS`, and `Linux` templates and Toptal’s `dotenv`, `direnv`, and
`vim` templates. Run `mise run git:generate-ignore` to refresh it. Add project-specific
rules for files such as `.env.local`, credentials, dependency directories, and
build outputs to each project’s `.gitignore`.

Bootstrap installs mise-managed hk globally with config-based Git hooks.
`hk install --global` requires Git 2.54 or newer; repositories without
`hk.pkl` remain unaffected.

See [reference](https://mise.jdx.dev/).

### macOS Touch ID for `sudo`

On macOS, bootstrap
declaratively maintains `/etc/pam.d/sudo_local` with Touch ID enabled, using
Apple’s update-persistent sudo override. Inspect the planned change before
applying it:

```sh
mise bootstrap files status
mise bootstrap files apply --dry-run
dotfiles
```

### Apple Container

On Apple silicon, Mise installs Apple Container and configures the
`dev.mise.apple-container` LaunchAgent to run `container system start` at
login. The launcher exits once Apple's services are running. Check the server
and its installation path with `container system status`.

The agent uses Mise's default data directory and the global tool link. After
upgrading, wait for workloads to finish before running `container system stop`
and `container system start` to load the new server and plugins.

Run `mise bootstrap services status` to inspect both LaunchAgents. Mise can
report `apple-container` as stopped after a successful launch, so use
`container system status` to check the running server.

Preview changes to either agent independently with the commands below.
Remove `--dry-run` to apply changes to just the named agent.

```sh
mise bootstrap services apply --dry-run apple-container
mise bootstrap services apply --dry-run socktainer
```

Mise starts Socktainer at login through `dev.mise.socktainer`. Run
`docker context use socktainer` once to select its Docker API, then verify
with `docker info`. On macOS, Mise installs the Docker CLI and kubectl
and links Compose and Buildx into `~/.config/docker/cli-plugins`.

### Docker Compose

`docker-compose run dotfiles`

## Platform paths

The shared PATH puts `~/.local/bin` first among user directories. Go, Cargo
and npm bins follow Mise-managed tools, in that order.
Mise loads the platform files in `conf.d/path/` through `auto_env`. Linux
adds Linuxbrew. macOS prioritizes Postgres.app 18 and adds Homebrew
after managed tools.

Declare Node.js and pnpm in the projects that need them. The shared
configuration sets npm paths but installs neither tool. It leaves pnpm's
global bin directory off PATH. Machine-specific CLIs such as Vercel
and Hill Climb stay in local configuration.

## Shell startup

All four shells start Mise directly from `~/.local/bin/mise`. On an existing
installation, remove the old `eval "$(mise activate …)"` lines from
`.bash_profile`, `.bashrc`, `.zprofile` and `.zshrc` once their user-local
replacements are present. Mise adds the new lines alongside the old ones.

The Mise fragment installs login shims for Bash and Zsh, interactive activation
for both shells, the first Fish snippet and Nushell's environment file.
Bash, Zsh and Fish load fnox, Pitchfork, Worktrunk and Starship in that order.
Each application owns a `shell/` directory and a Mise dotfile group. Follow
the fnox fragment when adding an integration. Bash and Zsh source their
`conf.d` snippets in filename order. Fish loads its own snippets directly.
Group entries inherit copy mode. Keep ordering in deployed names only.
Mise starts at 00, Bash history at 10, fnox at 20,
Pitchfork at 30, Worktrunk at 40, Starship at 90 and Zsh preferences at 99.
Bash history follows `XDG_STATE_HOME`. The macOS `~/.bash_sessions` link
keeps its fixed `~/.local/state/bash/sessions` destination because Mise
does not render templates in symlink sources.

Each tool's `postinstall` generates `init.nu` in its install directory.
`when = "always"` also covers tools already installed before bootstrap.
Direct writes can leave an empty or partial file if generation fails. Run
`mise -C "$HOME" install` to regenerate the integrations without starting Nu.

Mise copies each application's one-line `shell/nu` loader into
`nushell/autoload/`. It follows the tool's `global` link under
`~/.local/share/mise/installs`, so a project pin cannot change the shell integration.
Only Mise activates dynamically. Pitchfork has no Nu integration.

`dotfiles` does not request pruning. Run `mise bootstrap --prune-dotfiles` to remove
unchanged files from retired Mise groups, including local groups. To target
one group, run `mise dot unapply --group fnox-shell`.

When upgrading from the previous layout, review and back up Fish's
`conf.d/local.fish` and remove its old integration imports. Move the previous
generated Nu files `autoload/{fnox,wt}.nu` and `vendor/autoload/starship.nu`
outside autoload discovery to avoid duplicate initialization. Check both
the Nu config and data directories and preserve any local customizations.

## Agent skills

Mise automatically links global skills during bootstrap and on tool upgrades.
On a fresh machine the default directory is `~/.agents/skills`. Mise respects
existing agent directories and leaves unmanaged skills alone.

hk supplies hk-configure and hk-debug. fnox and pitchfork each supply their
own skill. The Git fragment declares gh and worktrunk from their upstream
repositories. Run `mise skills ls` to inspect versions. Use `mise skills upgrade`
to refresh external revisions and review the commit and checksum changes in
`mise.lock`. Automatic pruning is disabled.

## Weekly shared tool updates

The **Refresh Mise lockfile** workflow runs Mondays at 09:17 UTC. To run it
sooner, select **Run workflow** on `main`. It runs
`mise lock --global --bump --minimum-release-age 3d` in a clean checkout.
Only upgraded tool records in `mise.lock` go into the rolling
`automation/mise-lock` PR. Exact pins, configuration, skill revisions and
machine-local tools stay unchanged. No version changes means no PR.

Only the publication job gets write permissions. It uses GitHub’s built-in
`GITHUB_TOKEN` to push the lockfile and create or update the PR. No personal
token is required. When prompted, select **Approve workflows to run** on
the PR to start the standard test suite.

Review the version table, lockfile diff and test results before merging
manually. The updater replaces its own branch on subsequent updates.
Keep unrelated work on another branch.

The updater runs `mise audit --json` on the explicit backend and version
pairs in the shared lockfile for both platforms. It compares the proposed
versions with the baseline by backend and advisory ID. The Actions summary
lists introduced, resolved and remaining advisories and unchecked tools,
even when no update is eligible. Update PRs include the same report.
New advisories or a failed audit stop publication. Existing findings and
unsupported tools remain visible for review.

## Shared tool inventory

Download `mise-sbom-Linux-X64` or `mise-sbom-macOS-ARM64` from the
**Test install script** workflow run for a commit on `main`. Ubuntu 24.04
and macOS 15 each publish `mise.cdx.json` for 90 days. macOS 26 still
tests installation without publishing a duplicate inventory.

Each CycloneDX 1.6 file lists the shared Mise tools selected on that
platform. Download metadata can cover other locked platforms. The inventory
excludes Homebrew packages and libraries bundled inside tools. To reproduce
it from a clean checkout on the same platform, run
`MISE_CONFIG_DIR="$PWD" mise sbom > mise.cdx.json`.

The updater blocks the whole batch if a platform loses a pinned signer or
provenance method, or if either value changes. Check the Actions summary
for the tool, platform and field. Review legitimate signer changes separately.
New verification metadata and new releases with updated checksums are allowed.

## Installation verification

The shared config enables only the `provenance` category of Mise’s
`paranoid` setting. Mise rechecks supported publisher evidence during
installation, including locked downloads. This adds network requests and
can stop unattended installs when an attestation service is unavailable.
Retry when the service recovers. Keep the existing checksums, tree digests
and signer pins intact. Project trust settings are unchanged.

## GitHub security alerts

Mise security scans the shared configuration every Monday and on pushes
to main that change tool configuration, the lockfile or the scan itself.
Run `MISE_CONFIG_DIR="$PWD" mise audit --format sarif` from a clean checkout
to reproduce the host report. GitHub Code Scanning tracks Linux x64 and
macOS ARM64 separately. Findings raise alerts and clean reports close
resolved alerts. Incomplete scans and failed uploads fail the job.

Mise installs [lsd](https://github.com/lsd-rs/lsd) through Aqua on both
macOS and Linux, so the audit covers both platforms. The listing aliases
use One Dark colors with icons disabled. Use `l` or `ls` for a listing,
`la` to include hidden files, `ll` for details and `lt` for a tree.
