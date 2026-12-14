# dotfiles

Dotfiles, bootstrapped with [`mise`](https://mise.jdx.dev/).

## Setup

Bootstrap a new machine with the following script:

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

## Layout

This is a global mise configuration repository. `mise bootstrap --adopt` clones
the repository root into `${XDG_CONFIG_HOME:-$HOME/.config}/mise`; with the
default XDG configuration, that is `~/.config/mise`.

`config.toml`, `conf.d/`, `mise-tasks/`, `mise.lock`, and
`miserc.toml` are therefore kept at this repository's root. `mise-tasks/` holds
the test suite. Git tasks live in `conf.d/git/tasks/git/` and are available
from any working directory after adoption.

Each folder under `conf.d/` groups related tools, aliases, environment
variables, and dotfiles. For example, `grep/` pairs ripgrep with its `ag`
alias, `mise/` defines the `dotfiles` command, and `shell/` configures the
login shell. Relative sources resolve from the folder containing `mise.toml`.
`conf.d/xdg/mise.toml` sets the five XDG roots. `conf.d/path/mise.toml`
controls executable precedence. It loads before the XDG fragment, so it
uses `~/.local/bin` directly and Mise's built-in `xdg_data_home` for tool bins.

## XDG defaults

Bootstrap installs the pinned [xdg-shinobi fork](https://tangled.org/jason.morganson.me/xdg-shinobi)
from prebuilt GitHub releases. Run `mise run xdg:audit` to inspect your home.
After a version bump, run `mise run xdg:generate` and review the diff in
`conf.d/xdg-generated/mise.toml`. Mise loads this generated fragment directly.
The `xdg:generate` task calls xdg-shinobi directly from the XDG fragment.
The Rust CLI validates the mappings and atomically replaces the file with
`--output`. It exports all 161 mappings without exclusions. npm looks for its
optional initialization script at `$XDG_CONFIG_HOME/npm/config/npm-init.js`.
The generator sets Bash completion
to `$XDG_CONFIG_HOME/bash-completion/bash_completion` and Python history to
`$XDG_STATE_HOME/python_history`. Interactive Bash keeps its own history at
`$XDG_STATE_HOME/bash/history` without exporting `HISTFILE` to child shells.
The committed TOML resolves custom XDG roots without running the generator
at shell startup. Existing files stay in place. Review history paths before
moving old history files into the new locations.

Mise leaves `GNUPGHOME` and `TERMINFO_DIRS` to the caller. If a machine
stores keys in `$XDG_DATA_HOME/gnupg`, set `GNUPGHOME` locally before
updating to keep using that keyring. With no override, GnuPG normally
uses `~/.gnupg`. The generated `TERMINFO` still points to the user database.

Mise defaults `KUBECONFIG` to `$XDG_CONFIG_HOME/kube/config` and respects
an existing file path or colon-separated list. npm keeps logs under its
cache by default. pip and Python choose their own cache and user install
locations. Existing files stay in place.

SSH uses the terminal type supplied by the client for interactive sessions.
After updating an existing installation, check `~/.config/ssh/term.conf`.
If it contains only the old `Host *` rule setting `SetEnv TERM=xterm-256color`,
rename it to `term.conf.bak` outside the `*.conf` include pattern. Preserve
any local edits and review host-specific overrides separately.

## Portability boundary

The adopted mise runtime—root configuration, `conf.d/`, `mise-tasks/`,
and `mise.lock`—contains no personal-identity defaults. The xdg-shinobi
owner identifies the public dependency. The GitHub task derives Git identity and signing
keys from the authenticated `gh` user when available. Run
`mise run git:refresh-identity` after signing in to refresh both.

The installer, hosted installation endpoint, and site documentation are
distribution assets for this repository and intentionally retain the
`jasonmorganson/dotfiles` and `morganson.me` references.

## Usage

Pull the latest dotfiles and reapply the machine configuration:

```sh
dotfiles
```

`install.sh` installs `mise` to its standard user-local path, adds it to
`PATH`, then adopts and fast-forwards the global configuration:

> `mise bootstrap --adopt jasonmorganson/dotfiles --update --yes --force-dotfiles`

Bootstrap requires mise v2026.12.7 or newer. On macOS, it installs the Xcode
Command Line Tools before packages when they are missing; this may require sudo.
Preview Git settings changes
with `mise bootstrap settings apply git --dry-run`. Bootstrap replaces the full
`include.path` list and the conditional lists for `~/` and `/workspace/`. Keep
additional includes in the corresponding arrays in `conf.d/git/mise.toml`.

Bootstrap generates `~/.config/git/ignore` with gitnr using GitHub’s global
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

### Docker Compose

`docker-compose run dotfiles`

## Platform paths

The shared PATH includes local, npm, Go and Cargo bins and system fallbacks.
Mise loads the platform files in `conf.d/path/` through `auto_env`. Linux
adds Linuxbrew. macOS prioritizes Postgres.app 18 and adds Homebrew and
OrbStack after managed tools. The global config leaves pnpm bin selection
to the user's pnpm setup.

## Shell startup

The Mise fragment installs login shims for Bash and Zsh, interactive activation
for both shells, the first Fish snippet and Nushell's environment file.
Bash, Zsh and Fish load fnox, Pitchfork, Worktrunk and Starship in that order.
The application fragments own the snippets in each shell's `integrations/`
directory. Fish loads them from `local.fish` so they run once.
Nushell regenerates the fnox and Worktrunk user autoload files and the
Starship vendor autoload file. It does not load Pitchfork.

## Agent skills

Mise automatically links global skills during bootstrap and on tool upgrades.
On a fresh machine the default directory is `~/.agents/skills`. Mise respects
existing agent directories and leaves unmanaged skills alone.

hk supplies hk-configure and hk-debug. fnox and pitchfork each supply their
own skill. The Git fragment declares gh and worktrunk from their upstream
repositories. Run `mise skills ls` to inspect versions. Use `mise skills upgrade`
to refresh external revisions and review the commit and checksum changes in
`mise.lock`. Automatic pruning is disabled.
